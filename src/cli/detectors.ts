import fs from 'node:fs';
import path from 'node:path';

export type DetectedFact = {
  key: string;
  value: string;
  source: string;
  confidence: 'detected';
};

export type ScanResult = {
  projectName: string;
  framework: string;
  platforms: string[];
  facts: DetectedFact[];
  warnings: string[];
};

const read = (file: string) => {
  try {
    return fs.readFileSync(file, 'utf8');
  } catch {
    return '';
  }
};

const value = (content: string, pattern: RegExp) => pattern.exec(content)?.[1]?.trim() ?? '';

export function scanProject(directory: string): ScanResult {
  const root = path.resolve(directory);
  const projectName = path.basename(root);
  const facts: DetectedFact[] = [];
  const warnings: string[] = [];
  const add = (key: string, found: string, source: string) => {
    if (found) facts.push({ key, value: found, source, confidence: 'detected' });
  };

  const pubspecPath = path.join(root, 'pubspec.yaml');
  const pubspec = read(pubspecPath);
  const packageJsonPath = path.join(root, 'package.json');
  const packageJson = read(packageJsonPath);
  const platforms: string[] = [];
  let framework = 'Unknown';

  if (pubspec) {
    framework = 'Flutter';
    add('App display name', value(pubspec, /^name:\s*['"]?([^\r\n#'"]+)/m), 'pubspec.yaml');
    add('Flutter SDK constraint', value(pubspec, /^\s{2}flutter:\s*([^\r\n#]+)/m), 'pubspec.yaml');
    if (fs.existsSync(path.join(root, 'android'))) platforms.push('Android');
    if (fs.existsSync(path.join(root, 'ios'))) platforms.push('iOS');
    if (fs.existsSync(path.join(root, 'web'))) platforms.push('Web');
    if (fs.existsSync(path.join(root, 'windows'))) platforms.push('Windows');
    if (fs.existsSync(path.join(root, 'macos'))) platforms.push('macOS');
    if (fs.existsSync(path.join(root, 'linux'))) platforms.push('Linux');

    const gradleFiles = [
      path.join(root, 'android', 'app', 'build.gradle'),
      path.join(root, 'android', 'app', 'build.gradle.kts'),
    ];
    for (const file of gradleFiles) {
      const gradle = read(file);
      if (!gradle) continue;
      const source = path.relative(root, file).replaceAll(path.sep, '/');
      add('Application ID', value(gradle, /\bapplicationId\s*(?:=\s*)?["']([^"']+)["']/), source);
      add('Namespace', value(gradle, /\bnamespace\s*(?:=\s*)?["']([^"']+)["']/), source);
      add('compileSdk', value(gradle, /\bcompileSdk(?:Version)?\s*(?:=\s*)?(?:\(?\s*)?(\d+)/), source);
      if (facts.some((fact) => fact.source === source && fact.key === 'Application ID')) break;
    }

    const xcodeProject = path.join(root, 'ios');
    if (fs.existsSync(xcodeProject)) {
      const files = fs.readdirSync(xcodeProject, { recursive: true }) as string[];
      const pbxproj = files.find((file) => file.endsWith('.pbxproj'));
      if (pbxproj) {
        const relative = path.join(xcodeProject, pbxproj);
        const project = read(relative);
        add('Bundle identifier', value(project, /PRODUCT_BUNDLE_IDENTIFIER\s*=\s*([^;\s]+)/), path.relative(root, relative).replaceAll(path.sep, '/'));
        add('iOS deployment target', value(project, /IPHONEOS_DEPLOYMENT_TARGET\s*=\s*([^;\s]+)/), path.relative(root, relative).replaceAll(path.sep, '/'));
      }
    }
  } else if (packageJson) {
    try {
      const parsed = JSON.parse(packageJson) as { name?: string; dependencies?: Record<string, string>; devDependencies?: Record<string, string> };
      const deps = { ...parsed.dependencies, ...parsed.devDependencies };
      framework = deps.next ? 'Next.js' : deps['react-native'] ? 'React Native' : deps.react ? 'React' : 'Node.js';
      add('Package name', parsed.name ?? '', 'package.json');
      if (deps.next || deps.react) platforms.push('Web');
      if (deps['react-native']) {
        if (fs.existsSync(path.join(root, 'android'))) platforms.push('Android');
        if (fs.existsSync(path.join(root, 'ios'))) platforms.push('iOS');
      }
    } catch {
      warnings.push('package.json could not be parsed; package metadata was skipped.');
    }
  }

  if (framework === 'Unknown') warnings.push('No supported manifest found. Add metadata manually or run dev scan after adding a supported manifest.');
  if (platforms.length === 0) warnings.push('No platform folders or supported platform evidence were found. Platforms are left unknown.');
  if (!facts.length && framework !== 'Unknown') warnings.push('The project type was detected, but no additional metadata values were found.');

  return { projectName, framework, platforms, facts, warnings };
}
