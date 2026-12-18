# Changelog

## [1.0.0](https://github.com/Mohammadabouali-svg/arlint/compare/v0.8.2...v1.0.0) (2026-12-18)

### ⚠ BREAKING CHANGES

* arlint is now stable. Rule ids, CLI options, exit codes,
  the JSON and SARIF report fields and the library API change only in a new
  major version. Nothing changes in behaviour from 0.8.2.

### Documentation

* declare arlint stable for 1.0.0 ([99d7e9b](https://github.com/Mohammadabouali-svg/arlint/commit/99d7e9be7788d679f96d81a5456bb1537bcf571e))

## [0.8.2](https://github.com/Mohammadabouali-svg/arlint/compare/v0.8.1...v0.8.2) (2026-12-18)

## [0.8.1](https://github.com/Mohammadabouali-svg/arlint/compare/v0.8.0...v0.8.1) (2026-12-18)

### Bug Fixes

* let Arabic zero, one and two plural keys drop the count placeholder ([1416dab](https://github.com/Mohammadabouali-svg/arlint/commit/1416dabc62de899e6aa9034cd1915098598ee704))

## [0.8.0](https://github.com/Mohammadabouali-svg/arlint/compare/v0.7.0...v0.8.0) (2026-12-17)

### Features

* suppress problems with config overrides and Markdown comments ([43bc623](https://github.com/Mohammadabouali-svg/arlint/commit/43bc62308c87d260253b7d16c4b1b976e01995d8)), closes [#9](https://github.com/Mohammadabouali-svg/arlint/issues/9)

## [0.7.0](https://github.com/Mohammadabouali-svg/arlint/compare/v0.6.6...v0.7.0) (2026-12-17)

### Features

* add i18n/missing-keys and i18n/extra-keys rules ([93672fa](https://github.com/Mohammadabouali-svg/arlint/commit/93672faff0a307cb61aa4a7328c5354fcbb1bb3b)), closes [#8](https://github.com/Mohammadabouali-svg/arlint/issues/8)

## [0.6.6](https://github.com/Mohammadabouali-svg/arlint/compare/v0.6.5...v0.6.6) (2026-12-17)

### Bug Fixes

* report each bidi/unisolated-ltr span once ([fb12c9d](https://github.com/Mohammadabouali-svg/arlint/commit/fb12c9de3dfa422f5e9b74ec2ed862381e57dea2)), closes [#6](https://github.com/Mohammadabouali-svg/arlint/issues/6)
* treat Markdown emphasis delimiters as syntax ([d51d7d2](https://github.com/Mohammadabouali-svg/arlint/commit/d51d7d22643d47a1f177dc966fe7d03acf55d3af)), closes [#6](https://github.com/Mohammadabouali-svg/arlint/issues/6)

## [0.6.5](https://github.com/Mohammadabouali-svg/arlint/compare/v0.6.4...v0.6.5) (2026-12-17)

### Bug Fixes

* match only real Arabic locale names and survive a broken source file ([83f172a](https://github.com/Mohammadabouali-svg/arlint/commit/83f172a0e9d385866735988db23b356ac6e71986)), closes [#7](https://github.com/Mohammadabouali-svg/arlint/issues/7)

## [0.6.4](https://github.com/Mohammadabouali-svg/arlint/compare/v0.6.3...v0.6.4) (2026-12-17)

### Bug Fixes

* stop chars/lookalikes from rewriting Kurdish and Persian words ([13d142a](https://github.com/Mohammadabouali-svg/arlint/commit/13d142a512bd4d0fe25598eb282aa48a97a82384)), closes [#5](https://github.com/Mohammadabouali-svg/arlint/issues/5)

## [0.6.3](https://github.com/Mohammadabouali-svg/arlint/compare/v0.6.2...v0.6.3) (2026-12-17)

### Bug Fixes

* protect Markdown code and syntax from rules and fixes ([b1419c7](https://github.com/Mohammadabouali-svg/arlint/commit/b1419c7a8dcb1dc008cd0717c83ff7ef657f1b4b)), closes [#3](https://github.com/Mohammadabouali-svg/arlint/issues/3)

## [0.6.2](https://github.com/Mohammadabouali-svg/arlint/compare/v0.6.1...v0.6.2) (2026-12-17)

### Bug Fixes

* keep autofixes from changing text in three cases ([e2c5c57](https://github.com/Mohammadabouali-svg/arlint/commit/e2c5c572fa776b32a0417866aebe4ff14cca7221)), closes [#4](https://github.com/Mohammadabouali-svg/arlint/issues/4)

## [0.6.1](https://github.com/Mohammadabouali-svg/arlint/compare/v0.6.0...v0.6.1) (2026-12-16)

## [0.6.0](https://github.com/Mohammadabouali-svg/arlint/compare/v0.5.0...v0.6.0) (2026-12-16)

### Features

* add i18n/plural-forms rule ([ce29355](https://github.com/Mohammadabouali-svg/arlint/commit/ce29355b05c47d5d15285873ede2bd430183c6ba))

## [0.5.0](https://github.com/Mohammadabouali-svg/arlint/compare/v0.4.0...v0.5.0) (2026-12-16)

### Features

* add i18n/untranslated rule ([92ac651](https://github.com/Mohammadabouali-svg/arlint/commit/92ac6511616e2ecee05c3b6a4d88b680f13a5691))

## [0.4.0](https://github.com/Mohammadabouali-svg/arlint/compare/v0.3.0...v0.4.0) (2026-12-16)

### Features

* add i18n/placeholders rule with source-locale files ([5f7a288](https://github.com/Mohammadabouali-svg/arlint/commit/5f7a2887faf38351066dd04099fd652c6f5109fc))

## [0.3.0](https://github.com/Mohammadabouali-svg/arlint/compare/v0.2.0...v0.3.0) (2026-12-15)

### Features

* add bidi/unisolated-ltr rule ([cc0aca7](https://github.com/Mohammadabouali-svg/arlint/commit/cc0aca797d871b62663ab683a57ba96f0ca78ad0))

## [0.2.0](https://github.com/Mohammadabouali-svg/arlint/compare/v0.1.1...v0.2.0) (2026-12-15)

### Features

* add bidi/stray-controls rule ([c62d77f](https://github.com/Mohammadabouali-svg/arlint/commit/c62d77f2d89c74d82d6a2b84429156f613f7899a))

## [0.1.1](https://github.com/Mohammadabouali-svg/arlint/compare/v0.1.0...v0.1.1) (2026-12-15)
