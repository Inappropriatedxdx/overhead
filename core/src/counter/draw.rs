use super::Reading;
use std::sync::OnceLock;

pub struct Picture {
    pub width: i32,
    pub height: i32,
    pub pixels: Vec<u8>,
}

type Color = [f32; 4];
const fn rgb(hex: u32, a: f32) -> Color {
    [((hex >> 16) & 255) as f32 / 255.0, ((hex >> 8) & 255) as f32 / 255.0, (hex & 255) as f32 / 255.0, a]
}
const SHADE: Color = rgb(0x0F1C3F, 0.55);
const WHITE: Color = rgb(0xFFFFFF, 1.0);
const MINT: Color = rgb(0x73FBD3, 1.0);

struct Pen {
    k: f32,
    w: usize,
    h: usize,
    px: Vec<Color>,
}

impl Pen {
    fn new(w: f32, h: f32, k: f32) -> Self {
        let (w, h) = ((w * k).round() as usize, (h * k).round() as usize);
        Pen { k, w, h, px: vec![[0.0; 4]; w * h] }
    }

    fn dot(&mut self, x: usize, y: usize, c: Color, cover: f32) {
        let a = c[3] * cover.clamp(0.0, 1.0);
        if a > 0.0 && x < self.w && y < self.h {
            let p = &mut self.px[y * self.w + x];
            for i in 0..3 {
                p[i] = c[i] * a + p[i] * (1.0 - a);
            }
            p[3] = a + p[3] * (1.0 - a);
        }
    }

    fn fill(&mut self, [x0, y0, x1, y1]: [f32; 4], c: Color, distance: impl Fn(f32, f32) -> f32) {
        let k = self.k;
        let range = |a: f32, b: f32, max: usize| ((a * k - 1.0).max(0.0) as usize)..(((b * k + 1.0).max(0.0) as usize).min(max));
        for y in range(y0, y1, self.h) {
            for x in range(x0, x1, self.w) {
                let d = distance((x as f32 + 0.5) / k, (y as f32 + 0.5) / k);
                self.dot(x, y, c, 0.5 - d * k);
            }
        }
    }

    fn slab(&mut self, at: [f32; 4], radius: f32, c: Color) {
        self.fill(at, c, |x, y| slab(at, radius, x, y));
    }

    fn frame(&mut self, at: [f32; 4], radius: f32, thick: f32, c: Color) {
        self.fill(at, c, |x, y| {
            let d = slab(at, radius, x, y);
            d.max(-d - thick)
        });
    }

    fn text(&mut self, text: &str, x: f32, y: f32, size: f32, c: Color) {
        let font = font();
        let px = size * self.k;
        let cell = "0123456789".chars().map(|d| font.metrics(d, px).advance_width).fold(0.0, f32::max);
        let mut at = x * self.k;
        for l in text.chars() {
            let (m, cover) = font.rasterize(l, px);
            let room = if l.is_ascii_digit() || l == '–' { cell } else { m.advance_width };
            let left = (at + (room - m.advance_width) / 2.0).round() as i32 + m.xmin;
            let top = (y * self.k).round() as i32 - m.height as i32 - m.ymin;
            for (i, v) in cover.iter().enumerate() {
                let (px, py) = (left + (i % m.width) as i32, top + (i / m.width) as i32);
                if px >= 0 && py >= 0 {
                    self.dot(px as usize, py as usize, c, f32::from(*v) / 255.0);
                }
            }
            at += room;
        }
    }

    fn done(self) -> Picture {
        let byte = |v: f32| (v * 255.0).round() as u8;
        Picture { width: self.w as i32, height: self.h as i32, pixels: self.px.iter().flat_map(|p| [byte(p[2]), byte(p[1]), byte(p[0]), byte(p[3])]).collect() }
    }
}

fn slab([x0, y0, x1, y1]: [f32; 4], r: f32, x: f32, y: f32) -> f32 {
    let (dx, dy) = ((x0 + r - x).max(x - x1 + r), (y0 + r - y).max(y - y1 + r));
    dx.max(0.0).hypot(dy.max(0.0)) + dx.max(dy).min(0.0) - r
}

fn font() -> &'static fontdue::Font {
    static FONT: OnceLock<fontdue::Font> = OnceLock::new();
    FONT.get_or_init(|| {
        fontdue::Font::from_bytes(include_bytes!("../../assets/counter.ttf").as_slice(), fontdue::FontSettings::default())
            .expect("the font is part of the program")
    })
}

pub fn draw(r: &Reading, large: bool, loose: bool, scale: f32) -> Picture {
    const SIZE: f32 = 15.0;
    const SIDE: f32 = 8.0;
    const GAP: f32 = 9.0;
    const HEIGHT: f32 = 23.0;
    let cell = font().metrics('0', SIZE).advance_width;
    let width = SIDE * 2.0 + cell * 3.0 + if large { GAP + cell * 3.0 } else { 0.0 };
    let mut p = Pen::new(width, HEIGHT, scale);
    let all = [0.0, 0.0, width, HEIGHT];
    p.slab(all, 8.0, SHADE);
    if loose {
        p.frame(all, 8.0, 1.5, MINT);
    }
    let mut number = |v: Option<f32>, x: f32, c: Color| {
        let text = v.map_or("–".to_string(), |v| format!("{:.0}", v.min(999.0)));
        let free = (3 - text.chars().count()) as f32 * cell;
        p.text(&text, x + free / 2.0, 16.9, SIZE, c);
    };
    number(r.fps, SIDE, WHITE);
    if large {
        number(r.low1, SIDE + cell * 3.0 + GAP, MINT);
    }
    p.done()
}
