import { constants } from 'node:fs';
import { access, mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import gulp from 'gulp';
import { deleteAsync } from 'del';
import { glob } from 'glob';
import zip from 'gulp-zip';
import { HtmlValidate, FileSystemConfigLoader } from 'html-validate';
import { validate as validateCss } from 'csstree-validator';
import { ESLint } from 'eslint';
import axe from 'axe-core';
import { JSDOM } from 'jsdom';
import puppeteer from 'puppeteer-core';
import { AxePuppeteer } from '@axe-core/puppeteer';

/* =========================
  Path
========================= */
const destPath = {
  dir: './_test_source/',
  checkDir: './_test_dest_check/',
  validations: 'validations/',
  w3cCssValidation: 'w3c_css_validation/',
  w3cHtmlValidation: 'w3c_html_validation/',
  jsValidation: 'js_validation/'
};

async function writeJson(filePath, data) {
  await mkdir(path.dirname(filePath), { recursive: true });
  await writeFile(filePath, `${JSON.stringify(data, null, 2)}\n`, 'utf8');
}

async function sourceFiles(pattern) {
  return glob(pattern, {
    cwd: destPath.dir,
    nodir: true,
    posix: true
  });
}

/* =========================
  Task （既存のファイル削除）
========================= */
gulp.task('clean', function() {
  return deleteAsync([destPath.checkDir], {
    force: true,
    dot: true
  });
});

/* =========================
  Check CSS Task
========================= */
gulp.task('check_css', async function() {
  const files = await sourceFiles('**/*.css');
  const reports = [];

  for (const file of files) {
    const css = await readFile(path.join(destPath.dir, file), 'utf8');
    const messages = [...validateCss(css, file)].map((error) => ({
      name: error.name,
      message: error.message,
      property: error.property,
      css: error.css,
      line: error.line,
      column: error.column,
      loc: error.loc,
      details: error.details
    }));
    const report = {
      file,
      errorCount: messages.length,
      messages
    };
    reports.push(report);
    await writeJson(
      path.join(destPath.checkDir, destPath.w3cCssValidation, file.replace(/\.css$/i, '.json')),
      report
    );
  }

  await writeJson(
    path.join(destPath.checkDir, destPath.w3cCssValidation, 'validation-status.json'),
    {
      files: reports.length,
      invalid: reports.filter((item) => item.errorCount > 0).length
    }
  );
});

gulp.task('css_report', async function() {
  const files = await glob('**/*.json', {
    cwd: path.join(destPath.checkDir, destPath.w3cCssValidation),
    nodir: true,
    posix: true
  });

  for (const file of files) {
    if (file === 'validation-status.json') {
      continue;
    }
    const report = JSON.parse(
      await readFile(path.join(destPath.checkDir, destPath.w3cCssValidation, file), 'utf8')
    );
    await writeJson(
      path.join(destPath.checkDir, destPath.validations, 'css_validation', file),
      report
    );
  }
});

/* =========================
  Check HTML Task
========================= */
gulp.task('check_html', async function() {
  const htmlValidate = new HtmlValidate(new FileSystemConfigLoader());
  const files = await sourceFiles('**/*.html');
  const reports = [];

  for (const file of files) {
    const abs = path.resolve(destPath.dir, file);
    const report = await htmlValidate.validateFile(abs);
    reports.push({
      file,
      valid: report.valid,
      errorCount: report.errorCount,
      warningCount: report.warningCount,
      results: report.results
    });
  }

  await writeJson(
    path.join(destPath.checkDir, destPath.w3cHtmlValidation, 'validation-report.json'),
    reports
  );
  await writeJson(
    path.join(destPath.checkDir, destPath.w3cHtmlValidation, 'validation-status.json'),
    {
      files: reports.length,
      invalid: reports.filter((item) => !item.valid).length
    }
  );
});

gulp.task('html_report', async function() {
  const report = JSON.parse(
    await readFile(
      path.join(destPath.checkDir, destPath.w3cHtmlValidation, 'validation-report.json'),
      'utf8'
    )
  );
  await writeJson(
    path.join(destPath.checkDir, destPath.validations, 'html_validation', 'validation-report.json'),
    report
  );
});

/* =========================
  Check JS Task
========================= */
gulp.task('check_js', async function() {
  const eslint = new ESLint();
  const files = await sourceFiles('**/*.js');
  const absFiles = files.map((file) => path.resolve(destPath.dir, file));
  const results = absFiles.length > 0 ? await eslint.lintFiles(absFiles) : [];
  const jsonFormatter = await eslint.loadFormatter('json');
  const stylishFormatter = await eslint.loadFormatter('stylish');
  const stylish = stylishFormatter.format(results);

  if (stylish) {
    console.log(stylish);
  }

  await writeJson(
    path.join(destPath.checkDir, destPath.validations, destPath.jsValidation, 'eslint-report.json'),
    JSON.parse(jsonFormatter.format(results) || '[]')
  );
});

/* =========================
  Zip
========================= */
gulp.task('zip', function() {
  return gulp.src(path.posix.join(destPath.checkDir, destPath.validations, '**'), {
    encoding: false,
    allowEmpty: true,
    dot: true
  })
    .pipe(zip('validations.zip'))
    .pipe(gulp.dest(destPath.checkDir));
});

function summarizeAxe(file, results) {
  return {
    file,
    url: results.url,
    violations: results.violations,
    passes: results.passes.map((item) => ({
      id: item.id,
      impact: item.impact,
      description: item.description,
      nodes: item.nodes.length
    })),
    incomplete: results.incomplete.map((item) => ({
      id: item.id,
      impact: item.impact,
      description: item.description,
      help: item.help,
      nodes: item.nodes.length
    })),
    inapplicable: results.inapplicable.map((item) => item.id)
  };
}

async function resolveChrome() {
  const candidates = [
    process.env.CHROME_PATH,
    process.env.PUPPETEER_EXECUTABLE_PATH,
    '/usr/bin/google-chrome-stable',
    '/usr/bin/google-chrome',
    '/usr/local/bin/google-chrome',
    '/usr/bin/chromium-browser',
    '/usr/bin/chromium'
  ].filter(Boolean);

  for (const candidate of candidates) {
    try {
      await access(candidate, constants.X_OK);
      return candidate;
    } catch {
      // try next candidate
    }
  }

  return null;
}

async function runAxeWithChrome(files, executablePath) {
  const browser = await puppeteer.launch({
    executablePath,
    headless: true,
    args: [
      '--no-sandbox',
      '--disable-gpu',
      '--disable-dev-shm-usage',
      '--allow-file-access-from-files'
    ]
  });

  try {
    const reports = [];
    for (const file of files) {
      const abs = path.resolve(destPath.dir, file);
      const page = await browser.newPage();
      await page.goto(pathToFileURL(abs).href, {
        waitUntil: 'load',
        timeout: 30000
      });
      const results = await new AxePuppeteer(page).analyze();
      reports.push(summarizeAxe(file, results));
      await page.close();
    }
    return reports;
  } finally {
    await browser.close();
  }
}

async function runAxeWithJsdom(files) {
  const reports = [];

  for (const file of files) {
    const abs = path.resolve(destPath.dir, file);
    const html = await readFile(abs, 'utf8');
    const dom = new JSDOM(html, {
      url: pathToFileURL(abs).href,
      pretendToBeVisual: true,
      runScripts: 'outside-only'
    });

    try {
      const { window } = dom;
      window.document.elementFromPoint = function() {
        return null;
      };
      window.eval(axe.source);
      const results = await window.axe.run(window.document);
      reports.push(summarizeAxe(file, results));
    } finally {
      dom.window.close();
    }
  }

  return reports;
}

/* =========================
  aXe アクセシビリティチェックツール
========================= */
gulp.task('axe', async function() {
  const files = await sourceFiles('**/*.html');
  let reports = [];

  if (files.length > 0) {
    const executablePath = await resolveChrome();

    if (executablePath) {
      console.log(`axe: using Chrome at ${executablePath}`);
    } else {
      console.log('axe: Chrome not found, falling back to jsdom');
    }

    reports = executablePath
      ? await runAxeWithChrome(files, executablePath)
      : await runAxeWithJsdom(files);
  }

  await writeJson(
    path.join(destPath.checkDir, destPath.validations, 'accessibility', 'check_accessibility.json'),
    reports
  );
});

/* =========================
  Start Task
========================= */
gulp.task(
  'default',
  gulp.series(
    'clean',
    gulp.parallel('check_html', 'check_css'),
    gulp.parallel('css_report', 'html_report', 'check_js', 'axe'),
    'zip'
  )
);
