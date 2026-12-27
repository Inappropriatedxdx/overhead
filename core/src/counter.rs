mod draw;
mod window;

pub use draw::{draw, Picture};
pub use window::{open, wake};

use std::collections::VecDeque;
use std::sync::Mutex;
use std::time::{Duration, Instant};

#[derive(Default, Clone, Copy, Debug)]
pub struct Reading {
    pub fps: Option<f32>,
    pub low1: Option<f32>,
}

const MEMORY_MS: f32 = 10_000.0;
const SILENCE: Duration = Duration::from_secs(3);

#[derive(Default)]
struct Data {
    game: String,
    frames: VecDeque<f32>,
    sum: f32,
    fps: Option<f32>,
    at: Option<Instant>,
}

impl Data {
    fn add(&mut self, game: &str, ms: &[f32]) {
        if self.game != game {
            *self = Data { game: game.into(), ..Data::default() };
        }
        let sum: f32 = ms.iter().sum();
        if sum <= 0.0 {
            return;
        }
        self.fps = Some(ms.len() as f32 / sum * 1000.0);
        self.at = Some(Instant::now());
        self.sum += sum;
        self.frames.extend(ms);
        while self.sum > MEMORY_MS {
            self.sum -= self.frames.pop_front().unwrap_or(f32::MAX);
        }
    }

    fn reading(&self, now: Instant) -> Reading {
        if self.at.is_none_or(|t| now.duration_since(t) > SILENCE) {
            return Reading::default();
        }
        let mut worst: Vec<f32> = self.frames.iter().copied().collect();
        worst.sort_by(|a, b| b.total_cmp(a));
        let n = worst.len() / 100;
        Reading { fps: self.fps, low1: (n > 0).then(|| n as f32 / worst[..n].iter().sum::<f32>() * 1000.0) }
    }
}

static DATA: Mutex<Option<Data>> = Mutex::new(None);

pub fn feed(game: &str, ms: &[f32]) {
    DATA.lock().unwrap().get_or_insert_with(Data::default).add(game, ms);
    wake();
}

#[derive(Clone, Copy)]
pub struct Look {
    pub large: bool,
    pub at: Option<(i32, i32)>,
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn it_shows_what_windows_reported() {
        let mut d = Data::default();
        let now = Instant::now();
        assert!(d.reading(now).fps.is_none(), "nothing yet");
        d.add("valorant", &[4.0; 250]);
        let r = d.reading(Instant::now());
        assert_eq!((r.fps, r.low1.map(f32::round)), (Some(250.0), Some(250.0)));
        let mut batch = vec![4.0; 198];
        batch.extend([40.0; 2]);
        d.add("valorant", &batch);
        let r = d.reading(Instant::now());
        assert_eq!(r.fps.map(f32::round), Some(229.0), "200 frames in 872 ms");
        assert_eq!(r.low1.map(f32::round), Some(45.0), "4 of 450 frames: 40, 40, 4 and 4 ms");
        assert!(d.reading(Instant::now() + SILENCE * 2).fps.is_none(), "an old number is not a number");
        d.add("cs2", &[10.0; 100]);
        assert_eq!(d.frames.len(), 100, "another game starts from zero");
    }

    #[test]
    fn it_forgets_after_ten_seconds() {
        let mut d = Data::default();
        for _ in 0..30 {
            d.add("cs2", &[5.0; 200]);
        }
        assert!((1990..=2001).contains(&d.frames.len()), "{}", d.frames.len());
    }

    #[test]
    fn the_picture_is_whole() {
        let r = Reading { fps: Some(1234.0), low1: Some(171.0) };
        for (large, scale) in [(false, 1.0), (true, 1.0), (true, 1.5), (false, 2.25)] {
            let p = draw(&r, large, true, scale);
            assert_eq!(p.pixels.len(), (p.width * p.height * 4) as usize);
            assert!(p.pixels.chunks(4).all(|c| c[..3].iter().all(|v| *v <= c[3])), "color above alpha glows in Windows");
            assert_eq!(p.pixels[3], 0, "the corner is round");
        }
    }
}
