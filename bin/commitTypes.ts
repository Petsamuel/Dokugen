/**
 * Commit Types with Conventional Commits specification
 * Each type includes emoji, description, and detection patterns
 */

export interface CommitTypeConfig {
  type: string;
  emoji: string;
  description: string;
  patterns: {
    files?: RegExp[];
    keywords?: RegExp[];
    diffPatterns?: RegExp[];
  };
}

export interface GitDiff {
  raw: string;
  files: DiffFile[];
  stats: DiffStats;
}

export interface DiffFile {
  path: string;
  status: "added" | "modified" | "deleted" | "renamed";
  insertions: number;
  deletions: number;
}

export interface DiffStats {
  filesChanged: number;
  insertions: number;
  deletions: number;
  files: string[];
}

export interface CommitMessage {
  type: string;
  scope?: string;
  description: string;
  body?: string;
  breaking: boolean;
  emoji?: string;
  fullMessage: string;
}

export interface CommitOptions {
  template: boolean;
  ai: boolean;
  emoji: boolean;
  scope?: string;
  dryRun: boolean;
  interactive: boolean;
}

// Conventional Commit Types with rich metadata for detection
export const COMMIT_TYPES: CommitTypeConfig[] = [
  {
    type: "feat",
    emoji: "✨",
    description: "A new feature",
    patterns: {
      files: [/\.tsx?$/, /\.jsx?$/, /\.vue$/, /\.svelte$/],
      keywords: [
        /add(ed|ing)?/i,
        /implement(ed|ing)?/i,
        /creat(e|ed|ing)/i,
        /introduc(e|ed|ing)/i,
        /new/i,
      ],
      diffPatterns: [
        /^\+.*export\s+(function|class|const|interface)/m,
        /^\+.*app\.(get|post|put|delete|patch)/m,
      ],
    },
  },
  {
    type: "fix",
    emoji: "🐛",
    description: "A bug fix",
    patterns: {
      keywords: [
        /fix(ed|ing|es)?/i,
        /bug/i,
        /patch(ed|ing)?/i,
        /resolv(e|ed|ing)/i,
        /correct(ed|ing)?/i,
        /repair(ed|ing)?/i,
      ],
      diffPatterns: [
        /^\+.*catch\s*\(/m,
        /^\+.*if\s*\(\s*!?\w+\s*[!=]==?\s*(null|undefined)/m,
        /^\+.*\?\./m,
      ],
    },
  },
  {
    type: "docs",
    emoji: "📝",
    description: "Documentation only changes",
    patterns: {
      files: [
        /\.md$/i,
        /\.mdx$/i,
        /\.txt$/i,
        /readme/i,
        /changelog/i,
        /license/i,
        /contributing/i,
        /\.rst$/i,
      ],
      keywords: [
        /doc(s|ument)?/i,
        /readme/i,
        /comment(s)?/i,
        /jsdoc/i,
        /tsdoc/i,
      ],
      diffPatterns: [
        /^\+\s*\*\s/m,
        /^\+\s*\/\*\*/m,
        /^\+\s*\/\/\s/m,
        /^\+\s*#\s/m,
      ],
    },
  },
  {
    type: "style",
    emoji: "🎨",
    description: "Changes that do not affect the meaning of the code",
    patterns: {
      files: [
        /\.css$/i,
        /\.scss$/i,
        /\.sass$/i,
        /\.less$/i,
        /\.styl$/i,
        /prettier/i,
        /eslint/i,
        /\.editorconfig$/i,
      ],
      keywords: [
        /format(ted|ting)?/i,
        /style(d|s)?/i,
        /lint(ed|ing)?/i,
        /prettier/i,
        /whitespace/i,
        /indent(ation)?/i,
      ],
      diffPatterns: [/^[-+]\s+$/m],
    },
  },
  {
    type: "refactor",
    emoji: "♻️",
    description: "A code change that neither fixes a bug nor adds a feature",
    patterns: {
      keywords: [
        /refactor(ed|ing)?/i,
        /restructur(e|ed|ing)/i,
        /renam(e|ed|ing)/i,
        /mov(e|ed|ing)/i,
        /reorganiz(e|ed|ing)/i,
        /clean(ed|ing|up)?/i,
      ],
      diffPatterns: [/^-.*\n\+/m],
    },
  },
  {
    type: "perf",
    emoji: "⚡",
    description: "A code change that improves performance",
    patterns: {
      keywords: [
        /perf(ormance)?/i,
        /optimi(z|s)(e|ed|ing)/i,
        /speed(up)?/i,
        /fast(er)?/i,
        /cache/i,
        /memo(iz)?/i,
        /lazy/i,
      ],
      diffPatterns: [
        /^\+.*useMemo/m,
        /^\+.*useCallback/m,
        /^\+.*cache/im,
        /^\+.*lazy/im,
      ],
    },
  },
  {
    type: "test",
    emoji: "🧪",
    description: "Adding missing tests or correcting existing tests",
    patterns: {
      files: [
        /\.test\.[jt]sx?$/i,
        /\.spec\.[jt]sx?$/i,
        /test\//,
        /__tests__\//,
        /\.cy\.[jt]s$/i,
      ],
      keywords: [
        /test(s|ing|ed)?/i,
        /spec(s)?/i,
        /assert(ion)?/i,
        /expect/i,
        /mock(ed|ing)?/i,
        /stub(bed|bing)?/i,
      ],
      diffPatterns: [
        /^\+.*describe\s*\(/m,
        /^\+.*it\s*\(/m,
        /^\+.*test\s*\(/m,
        /^\+.*expect\s*\(/m,
      ],
    },
  },
  {
    type: "chore",
    emoji: "🔧",
    description: "Other changes that don't modify src or test files",
    patterns: {
      files: [
        /package\.json$/i,
        /package-lock\.json$/i,
        /yarn\.lock$/i,
        /pnpm-lock\.yaml$/i,
        /\.gitignore$/i,
        /\.nvmrc$/i,
        /\.node-version$/i,
      ],
      keywords: [
        /chore/i,
        /maintain(ed|ing)?/i,
        /updat(e|ed|ing)\s*(dep|package|version)/i,
        /bump(ed|ing)?/i,
        /upgrad(e|ed|ing)/i,
      ],
    },
  },
  {
    type: "ci",
    emoji: "👷",
    description: "Changes to CI configuration files and scripts",
    patterns: {
      files: [
        /\.github\/workflows\//,
        /\.gitlab-ci\.yml$/i,
        /\.travis\.yml$/i,
        /jenkins/i,
        /\.circleci\//,
        /azure-pipelines/i,
        /Dockerfile$/i,
        /docker-compose/i,
      ],
      keywords: [
        /ci(\/cd)?/i,
        /pipeline/i,
        /workflow/i,
        /deploy(ment)?/i,
        /docker/i,
        /kubernetes/i,
        /k8s/i,
      ],
    },
  },
  {
    type: "build",
    emoji: "📦",
    description:
      "Changes that affect the build system or external dependencies",
    patterns: {
      files: [
        /webpack/i,
        /vite\.config/i,
        /rollup/i,
        /esbuild/i,
        /tsconfig\.json$/i,
        /babel/i,
        /\.babelrc/i,
        /gulpfile/i,
        /gruntfile/i,
      ],
      keywords: [
        /build(ing)?/i,
        /compil(e|ed|ing)/i,
        /bundl(e|ed|ing)/i,
        /webpack/i,
        /vite/i,
        /rollup/i,
      ],
    },
  },
  {
    type: "revert",
    emoji: "⏪",
    description: "Reverts a previous commit",
    patterns: {
      keywords: [/revert(ed|ing)?/i, /undo(ing)?/i, /rollback/i],
    },
  },
];

// Breaking change patterns
export const BREAKING_PATTERNS: RegExp[] = [
  /BREAKING[\s_-]?CHANGE/i,
  /^\-\s*export\s+(function|class|const|interface|type)\s+\w+/m, // Removed exports
  /^\-.*public\s+(async\s+)?\w+\s*\(/m, // Removed public methods
  /major\s*version/i,
  /deprecated?/i,
  /remov(e|ed|ing)\s*(api|endpoint|function|method|class)/i,
];

// Get commit type by name
export const getCommitType = (type: string): CommitTypeConfig | undefined => {
  return COMMIT_TYPES.find((t) => t.type === type);
};

// Format commit message according to Conventional Commits
export const formatCommitMessage = (
  type: string,
  description: string,
  options: {
    scope?: string;
    breaking?: boolean;
    emoji?: boolean;
    body?: string;
  } = {}
): string => {
  const typeConfig = getCommitType(type);
  const emojiPrefix = options.emoji && typeConfig ? `${typeConfig.emoji} ` : "";
  const scopePart = options.scope ? `(${options.scope})` : "";
  const breakingMark = options.breaking ? "!" : "";

  let message = `${emojiPrefix}${type}${scopePart}${breakingMark}: ${description}`;

  if (options.body) {
    message += `\n\n${options.body}`;
  }

  if (options.breaking && !options.body?.includes("BREAKING CHANGE")) {
    message += `\n\nBREAKING CHANGE: ${description}`;
  }

  return message;
};
