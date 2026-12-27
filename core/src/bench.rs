use serde::{Deserialize, Serialize};
use std::hint::black_box;
use std::path::PathBuf;
use std::sync::atomic::{AtomicBool, AtomicU64, Ordering};
use std::time::{Duration, Instant};

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
pub struct Score {
    pub at: u64,
    pub single: u32,
    pub multi: u32,
    pub latency_ns: f32,
    pub bandwidth_gb: f32,
    #[serde(default)]
    pub gpu: Option<u32>,
}

fn work(seed: u64, rounds: u32) -> u64 {
    let (mut h, mut x) = (seed | 1, 1.000_1f64);
    for i in 0..rounds {
        h ^= h << 13;
        h ^= h >> 7;
        h ^= h << 17;
        x = x * 1.000_000_7 + (h & 0xFFFF) as f64 * 1e-9;
        if x > 4.0 {
            x = x.sqrt();
        }
        h = h.wrapping_add(x.to_bits()).rotate_left(i & 31);
    }
    h
}

const ROUNDS: u32 = 200_000;

fn speed(threads: usize, time: Duration) -> u32 {
    let done = AtomicU64::new(0);
    let began = Instant::now();
    std::thread::scope(|s| {
        for t in 0..threads {
            let done = &done;
            s.spawn(move || {
                while began.elapsed() < time {
                    black_box(work(black_box(t as u64 + 7), ROUNDS));
                    done.fetch_add(1, Ordering::Relaxed);
                }
            });
        }
    });
    (done.load(Ordering::Relaxed) as f64 / began.elapsed().as_secs_f64()) as u32
}

fn latency() -> f32 {
    let n = 64 << 20 >> 2;
    let mut next: Vec<u32> = (0..n as u32).collect();
    let mut r = 0x9E37_79B9_7F4A_7C15u64;
    for i in (1..n).rev() {
        r ^= r << 13;
        r ^= r >> 7;
        r ^= r << 17;
        next.swap(i, (r % i as u64) as usize);
    }
    let steps = 4_000_000;
    let mut at = 0u32;
    let t = Instant::now();
    for _ in 0..steps {
        at = next[at as usize];
    }
    black_box(at);
    t.elapsed().as_nanos() as f32 / steps as f32
}

fn bandwidth() -> f32 {
    let threads = std::thread::available_parallelism().map_or(2, |n| n.get()).min(8);
    let size = 256 << 20 >> 3;
    let source = vec![1u64; size];
    let mut target = vec![0u64; size];
    let part = size.div_ceil(threads);
    let passes = 4;
    let t = Instant::now();
    for _ in 0..passes {
        std::thread::scope(|s| {
            for (a, b) in source.chunks(part).zip(target.chunks_mut(part)) {
                s.spawn(move || b.copy_from_slice(a));
            }
        });
        black_box(&target);
    }
    (size * 8 * 2 * passes) as f32 / 1e9 / t.elapsed().as_secs_f32()
}

fn path() -> PathBuf {
    crate::data_dir().join("benchmarks.json")
}

pub fn history() -> Vec<Score> {
    std::fs::read(path()).ok().and_then(|b| serde_json::from_slice(&b).ok()).unwrap_or_default()
}

pub fn run(gpu: Option<u32>, step: impl Fn(&str)) -> Score {
    let time = Duration::from_millis(1500);
    step("One core");
    let single = speed(1, time);
    step("All cores");
    let multi = speed(std::thread::available_parallelism().map_or(1, |n| n.get()), time);
    step("Memory latency");
    let latency_ns = latency();
    step("Memory bandwidth");
    let bandwidth_gb = bandwidth();
    let at = std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).map_or(0, |d| d.as_secs());
    let s = Score { at, single, multi, latency_ns, bandwidth_gb, gpu };
    let mut all = history();
    all.push(s.clone());
    let old = all.len().saturating_sub(30);
    let _ = serde_json::to_vec(&all[old..]).map(|b| std::fs::write(path(), b));
    s
}

#[derive(Serialize, Clone, Debug, PartialEq)]
pub struct Stress {
    pub seconds: u32,
    pub of: u32,
    pub errors: u32,
    pub done: bool,
}

pub fn stress(seconds: u32, stop: &AtomicBool, tell: impl Fn(Stress)) -> Stress {
    let threads = std::thread::available_parallelism().map_or(1, |n| n.get());
    let expected: Vec<u64> = (0..threads as u64).map(|t| work(t + 7, ROUNDS)).collect();
    let errors = AtomicU64::new(0);
    let over = AtomicBool::new(false);
    let began = Instant::now();
    std::thread::scope(|s| {
        for (t, want) in expected.iter().enumerate() {
            let (errors, over) = (&errors, &over);
            s.spawn(move || {
                let mut memory = vec![0u64; 24 << 20 >> 3];
                let mut turn = 0u64;
                while !over.load(Ordering::Relaxed) {
                    for _ in 0..40 {
                        if black_box(work(black_box(t as u64 + 7), ROUNDS)) != *want {
                            errors.fetch_add(1, Ordering::Relaxed);
                        }
                    }
                    turn = turn.wrapping_add(0x9E37_79B9_7F4A_7C15);
                    memory.iter_mut().enumerate().for_each(|(i, m)| *m = turn ^ i as u64);
                    black_box(&mut memory);
                    let bad = memory.iter().enumerate().filter(|(i, m)| **m != turn ^ *i as u64).count();
                    errors.fetch_add(bad as u64, Ordering::Relaxed);
                }
            });
        }
        loop {
            std::thread::sleep(Duration::from_millis(500));
            let now = (began.elapsed().as_secs() as u32).min(seconds);
            let e = errors.load(Ordering::Relaxed) as u32;
            if now >= seconds || e > 0 || stop.load(Ordering::Relaxed) {
                over.store(true, Ordering::Relaxed);
                break;
            }
            tell(Stress { seconds: now, of: seconds, errors: e, done: false });
        }
    });
    Stress { seconds: (began.elapsed().as_secs() as u32).min(seconds), of: seconds, errors: errors.load(Ordering::Relaxed) as u32, done: true }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn the_same_work_has_the_same_answer() {
        assert_eq!(work(7, 5000), work(7, 5000));
        assert_ne!(work(7, 5000), work(8, 5000));
    }
    #[test]
    fn a_stable_pc_shows_no_errors_and_stop_works() {
        let stop = AtomicBool::new(false);
        let r = stress(1, &stop, |_| {});
        assert_eq!((r.errors, r.done), (0, true));
        stop.store(true, Ordering::Relaxed);
        assert!(stress(60, &stop, |_| {}).seconds < 5);
    }
}
