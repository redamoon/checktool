# HTML・CSS・JS CheckTask

コードのチェックツールとして使用するためのGulpタスクです。<br>
エラーレポートは `_test_dest_check/validations` ディレクトリに格納されます。

## チェックツール

| 対象 | パッケージ | 備考 |
| --- | --- | --- |
| HTML | [html-validate](https://html-validate.org/) | 旧 `gulp-w3c-html-validation` のローカル代替 |
| CSS | [csstree-validator](https://github.com/csstree/validator) | 旧 `gulp-w3c-css` のローカル代替 |
| JS | [ESLint](https://eslint.org/) | 旧 JSHint / Plato の代替 |
| Accessibility | [axe-core](https://github.com/dequelabs/axe-core) | 旧 `gulp-axe-webdriver` の代替 |

## Node Version

* Node.js `^22.22.2` または `>=24.8.0`（推奨: v22.24.0）

## Install

```
yarn install
```

## Start

HTML・CSS・JS・アクセシビリティのチェックを行い、レポートを ZIP にまとめます。

```
yarn start
```

## axe

アクセシビリティのチェックのみを実行します。Chrome / Chromium があればそれを使い、見つからない場合は jsdom にフォールバックします。実行ファイルの場所は `CHROME_PATH` または `PUPPETEER_EXECUTABLE_PATH` で指定できます。

```
yarn axe
```
