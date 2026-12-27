# Security

Found a way to make Overhead run something it should not, or to read data from the server? Please do not open a public issue. Use **Report a vulnerability** in the Security tab of this repository.

What matters most:

- the parts that run with admin rights: `core/src/helper.rs`, `core/src/fps.rs`, `core/src/gpu.rs`
- the list of pages and programs the app may open, in `app/src/commands.rs`
- what is sent and stored: `core/src/share.rs` and `server/`

Only the newest version gets fixes.
