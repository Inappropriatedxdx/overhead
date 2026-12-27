CREATE TABLE setups (
  id INTEGER PRIMARY KEY,
  owner TEXT NOT NULL,
  cpu TEXT NOT NULL,
  gpu TEXT NOT NULL,
  threads INTEGER NOT NULL,
  ram_gb INTEGER NOT NULL,
  ram_ddr INTEGER NOT NULL,
  ram_mhz INTEGER NOT NULL,
  ram_sticks INTEGER NOT NULL,
  UNIQUE (owner, cpu, gpu, threads, ram_gb, ram_ddr, ram_mhz, ram_sticks)
);
CREATE INDEX setups_cpu ON setups (cpu);
CREATE INDEX setups_gpu ON setups (gpu);

CREATE TABLE benchmarks (
  id INTEGER PRIMARY KEY,
  setup INTEGER NOT NULL REFERENCES setups (id) ON DELETE CASCADE,
  day TEXT NOT NULL,
  app TEXT NOT NULL,
  single INTEGER NOT NULL,
  multi INTEGER NOT NULL,
  latency_ns REAL NOT NULL,
  bandwidth_gb REAL NOT NULL,
  gpu INTEGER
);
CREATE INDEX benchmarks_setup ON benchmarks (setup);

CREATE TABLE games (
  id INTEGER PRIMARY KEY,
  setup INTEGER NOT NULL REFERENCES setups (id) ON DELETE CASCADE,
  day TEXT NOT NULL,
  app TEXT NOT NULL,
  game TEXT NOT NULL,
  width INTEGER NOT NULL,
  height INTEGER NOT NULL,
  hz INTEGER NOT NULL,
  minutes INTEGER NOT NULL,
  average REAL NOT NULL,
  low1 REAL NOT NULL,
  stutters REAL NOT NULL,
  capped INTEGER NOT NULL
);
CREATE INDEX games_setup ON games (setup, game);
