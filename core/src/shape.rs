pub fn spring(t: f64) -> f64 {
    if t >= 1.0 {
        return 1.0;
    }
    let x = 8.7 * t.max(0.0);
    1.0 - (1.0 + x) * (-x).exp()
}

pub fn landing(from: [f64; 4], (w, h): (f64, f64), area: [f64; 4]) -> [f64; 4] {
    let place = |start: f64, long: f64, new: f64, low: f64, room: f64| (start + (long - new) / 2.0).min(low + room - new).max(low);
    [place(from[0], from[2], w, area[0], area[2]), place(from[1], from[3], h, area[1], area[3]), w, h]
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_window_stays_on_the_screen() {
        let (area, wide, start) = ([0.0, 0.0, 1920.0, 1040.0], (1200.0, 675.0), |x| [x, 140.0, 420.0, 760.0]);
        assert_eq!(landing(start(750.0), wide, area), [360.0, 182.5, 1200.0, 675.0]);
        assert_eq!(landing(start(1500.0), wide, area)[0], 720.0, "right edge");
        assert_eq!(landing(start(0.0), wide, area)[0], 0.0, "left edge");
        assert_eq!(landing(start(100.0), wide, [0.0, 0.0, 1000.0, 600.0])[..2], [0.0, 0.0], "larger than the screen");
    }

    #[test]
    fn the_spring_matches_the_page() {
        for (t, v) in [(0.0, 0.0), (0.25, 0.6452), (0.5, 0.9336), (1.0, 1.0)] {
            assert!((spring(t) - v).abs() < 0.02, "{t}: {}", spring(t));
        }
    }
}
