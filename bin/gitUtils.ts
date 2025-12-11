/**
 * Git Utilities for Commit Message Generation
 * Handles git diff parsing, type detection, and scope extraction
 */

import { execSync } from "child_process";
import {
  COMMIT_TYPES,
  BREAKING_PATTERNS,
  CommitTypeConfig,
  GitDiff,
  DiffFile,
  DiffStats,
  formatCommitMessage,
  CommitMessage,
} from "./commitTypes.js";

/**
 * Check if there are staged changes
 */
export const hasStagedChanges = (): boolean => {
  try {
    const output = execSync("git diff --cached --name-only", {
      encoding: "utf-8",
    }).trim();
    return output.length > 0;
  } catch {
    return false;
  }
};

/**
 * Check if current directory is a git repository
 */
export const isGitRepository = (): boolean => {
  try {
    execSync("git rev-parse --is-inside-work-tree", {
      encoding: "utf-8",
      stdio: "pipe",
    });
    return true;
  } catch {
    return false;
  }
};

/**
 * Get the raw git diff for staged changes
 */
export const getStagedDiff = (): string => {
  try {
    return execSync("git diff --cached", { encoding: "utf-8" });
  } catch {
    return "";
  }
};

/**
 * Get diff statistics (files changed, insertions, deletions)
 */
export const getDiffStats = (): DiffStats => {
  try {
    const diffStatOutput = execSync("git diff --cached --stat", {
      encoding: "utf-8",
    });
    const fileNamesOutput = execSync("git diff --cached --name-only", {
      encoding: "utf-8",
    });
    const numericStatOutput = execSync("git diff --cached --numstat", {
      encoding: "utf-8",
    });

    const changedFiles = fileNamesOutput.trim().split("\n").filter(Boolean);

    let totalInsertions = 0;
    let totalDeletions = 0;

    numericStatOutput
      .trim()
      .split("\n")
      .forEach((lineContent) => {
        const [insertionsCount, deletionsCount] = lineContent.split("\t");
        if (insertionsCount !== "-")
          totalInsertions += parseInt(insertionsCount) || 0;
        if (deletionsCount !== "-")
          totalDeletions += parseInt(deletionsCount) || 0;
      });

    return {
      filesChanged: changedFiles.length,
      insertions: totalInsertions,
      deletions: totalDeletions,
      files: changedFiles,
    };
  } catch {
    return { filesChanged: 0, insertions: 0, deletions: 0, files: [] };
  }
};

/**
 * Parse diff to get per-file information
 */
export const parseDiffFiles = (): DiffFile[] => {
  try {
    const numericStatOutput = execSync("git diff --cached --numstat", {
      encoding: "utf-8",
    });
    const fileStatusOutput = execSync("git diff --cached --name-status", {
      encoding: "utf-8",
    });

    const fileStatusMap = new Map<string, string>();
    fileStatusOutput
      .trim()
      .split("\n")
      .forEach((lineContent) => {
        const lineParts = lineContent.split("\t");
        if (lineParts.length >= 2) {
          const statusCharacter = lineParts[0][0];
          const filePath = lineParts[lineParts.length - 1];
          fileStatusMap.set(filePath, statusCharacter);
        }
      });

    return numericStatOutput
      .trim()
      .split("\n")
      .filter(Boolean)
      .map((lineContent) => {
        const [insertionsCount, deletionsCount, filePath] =
          lineContent.split("\t");
        const statusCharacter = fileStatusMap.get(filePath) || "M";

        let fileStatus: DiffFile["status"] = "modified";
        if (statusCharacter === "A") fileStatus = "added";
        else if (statusCharacter === "D") fileStatus = "deleted";
        else if (statusCharacter === "R") fileStatus = "renamed";

        return {
          path: filePath,
          status: fileStatus,
          insertions:
            insertionsCount === "-" ? 0 : parseInt(insertionsCount) || 0,
          deletions: deletionsCount === "-" ? 0 : parseInt(deletionsCount) || 0,
        };
      });
  } catch {
    return [];
  }
};

/**
 * Get complete diff information
 */
export const getGitDiff = (): GitDiff => {
  return {
    raw: getStagedDiff(),
    files: parseDiffFiles(),
    stats: getDiffStats(),
  };
};

/**
 * Detect the most likely commit type based on diff analysis
 */
export const detectCommitType = (
  diff: GitDiff
): { type: CommitTypeConfig; confidence: number; reason: string } => {
  const typeScores: Map<string, { score: number; reasons: string[] }> =
    new Map();

  // Initialize scores for each commit type
  COMMIT_TYPES.forEach((commitTypeConfig: CommitTypeConfig) =>
    typeScores.set(commitTypeConfig.type, { score: 0, reasons: [] })
  );

  const { raw: rawDiffContent, files: diffFiles, stats: diffStats } = diff;
  const changedFilePaths = diffStats.files;

  // Analyze each commit type
  COMMIT_TYPES.forEach((commitTypeConfig: CommitTypeConfig) => {
    const currentTypeScore = typeScores.get(commitTypeConfig.type)!;

    // Check file patterns
    if (commitTypeConfig.patterns.files) {
      for (const changedFile of changedFilePaths) {
        for (const filePattern of commitTypeConfig.patterns.files) {
          if (filePattern.test(changedFile)) {
            currentTypeScore.score += 15;
            currentTypeScore.reasons.push(`File pattern match: ${changedFile}`);
            break;
          }
        }
      }
    }

    // Check diff content patterns
    if (commitTypeConfig.patterns.diffPatterns) {
      for (const diffPattern of commitTypeConfig.patterns.diffPatterns) {
        if (diffPattern.test(rawDiffContent)) {
          currentTypeScore.score += 25;
          currentTypeScore.reasons.push(
            `Diff pattern match: ${diffPattern.source.slice(0, 30)}...`
          );
          break;
        }
      }
    }

    // Check for keywords in the diff
    if (commitTypeConfig.patterns.keywords) {
      for (const keywordPattern of commitTypeConfig.patterns.keywords) {
        const keywordMatches = rawDiffContent.match(
          new RegExp(keywordPattern.source, "gi")
        );
        if (keywordMatches) {
          currentTypeScore.score += Math.min(keywordMatches.length * 5, 20);
          currentTypeScore.reasons.push(`Keyword found: ${keywordMatches[0]}`);
          break;
        }
      }
    }
  });

  // Special scoring adjustments

  // If only docs files changed, strongly prefer docs
  const allDocumentationFiles = changedFilePaths.every(
    (filePath: string) =>
      /\.(md|mdx|txt|rst)$/i.test(filePath) ||
      /readme|changelog|license|contributing/i.test(filePath)
  );
  if (allDocumentationFiles && changedFilePaths.length > 0) {
    typeScores.get("docs")!.score += 50;
    typeScores.get("docs")!.reasons.push("All files are documentation");
  }

  // If only test files changed, strongly prefer test
  const allTestFiles = changedFilePaths.every(
    (filePath: string) =>
      /\.(test|spec)\.[jt]sx?$/i.test(filePath) ||
      /test\/|__tests__\//.test(filePath)
  );
  if (allTestFiles && changedFilePaths.length > 0) {
    typeScores.get("test")!.score += 50;
    typeScores.get("test")!.reasons.push("All files are tests");
  }

  // If only config/lock files changed, prefer chore
  const allConfigurationFiles = changedFilePaths.every(
    (filePath: string) =>
      /\.(json|yaml|yml|toml|lock)$/i.test(filePath) ||
      /config|rc$/i.test(filePath)
  );
  if (allConfigurationFiles && changedFilePaths.length > 0) {
    typeScores.get("chore")!.score += 30;
    typeScores.get("chore")!.reasons.push("All files are configuration");
  }

  // If mostly additions (new code), boost feat
  if (diffStats.insertions > diffStats.deletions * 3) {
    typeScores.get("feat")!.score += 15;
    typeScores.get("feat")!.reasons.push("Mostly new code added");
  }

  // If similar lines changed (refactoring pattern), boost refactor
  if (
    Math.abs(diffStats.insertions - diffStats.deletions) <
      diffStats.filesChanged * 5 &&
    diffStats.insertions > 10
  ) {
    typeScores.get("refactor")!.score += 10;
    typeScores
      .get("refactor")!
      .reasons.push("Similar insertions and deletions");
  }

  // Find the winning commit type
  let highestScore = 0;
  let winningType: CommitTypeConfig = COMMIT_TYPES[0];
  let winningReasons: string[] = [];

  for (const [commitTypeName, scoreData] of typeScores) {
    if (scoreData.score > highestScore) {
      highestScore = scoreData.score;
      winningType = COMMIT_TYPES.find(
        (commitType: CommitTypeConfig) => commitType.type === commitTypeName
      )!;
      winningReasons = scoreData.reasons;
    }
  }

  // Default to feat if no strong signals
  if (highestScore < 10) {
    winningType = COMMIT_TYPES.find(
      (commitType: CommitTypeConfig) => commitType.type === "feat"
    )!;
    winningReasons = ["Default: no strong signals detected"];
    highestScore = 10;
  }

  // Calculate confidence (0-100)
  const confidencePercentage = Math.min(
    Math.round((highestScore / 80) * 100),
    100
  );

  return {
    type: winningType,
    confidence: confidencePercentage,
    reason: winningReasons[0] || "Pattern analysis",
  };
};

/**
 * Auto-detect scope from file paths
 */
export const detectScope = (files: string[]): string | undefined => {
  if (files.length === 0) return undefined;

  // Common scope patterns
  const scopePatterns = [
    { pattern: /^src\/([^/]+)\//, extract: (m: RegExpMatchArray) => m[1] },
    { pattern: /^packages\/([^/]+)\//, extract: (m: RegExpMatchArray) => m[1] },
    { pattern: /^apps\/([^/]+)\//, extract: (m: RegExpMatchArray) => m[1] },
    { pattern: /^libs\/([^/]+)\//, extract: (m: RegExpMatchArray) => m[1] },
    {
      pattern: /^(server|client|api|web|mobile|cli|bin)\//,
      extract: (m: RegExpMatchArray) => m[1],
    },
    {
      pattern:
        /^(components|hooks|utils|services|models|controllers|routes|middleware)\//,
      extract: (m: RegExpMatchArray) => m[1],
    },
  ];

  const scopeCounts = new Map<string, number>();

  for (const file of files) {
    for (const { pattern, extract } of scopePatterns) {
      const match = file.match(pattern);
      if (match) {
        const scope = extract(match);
        scopeCounts.set(scope, (scopeCounts.get(scope) || 0) + 1);
        break;
      }
    }
  }

  // Find most common scope
  let maxCount = 0;
  let detectedScope: string | undefined;

  for (const [scope, count] of scopeCounts) {
    if (count > maxCount) {
      maxCount = count;
      detectedScope = scope;
    }
  }

  // Only return scope if it covers majority of files
  if (maxCount >= files.length * 0.5) {
    return detectedScope;
  }

  // If all files are in the same directory, use that
  if (files.length > 0) {
    const firstDir = files[0].split(/[/\\]/)[0];
    if (
      files.every(
        (f) => f.startsWith(firstDir + "/") || f.startsWith(firstDir + "\\")
      )
    ) {
      return firstDir;
    }
  }

  return undefined;
};

/**
 * Check for breaking changes in the diff
 */
export const detectBreakingChanges = (
  diff: string
): { isBreaking: boolean; indicators: string[] } => {
  const indicators: string[] = [];

  for (const pattern of BREAKING_PATTERNS) {
    const match = diff.match(pattern);
    if (match) {
      indicators.push(match[0].trim());
    }
  }

  return {
    isBreaking: indicators.length > 0,
    indicators,
  };
};

/**
 * Generate a simple commit message without AI
 */
export const generateSimpleMessage = (
  type: string,
  files: string[],
  stats: DiffStats,
  options: { scope?: string; emoji?: boolean; breaking?: boolean } = {}
): string => {
  const scope = options.scope || detectScope(files);

  // Generate description based on files
  let description = "";

  if (files.length === 1) {
    const fileName = files[0].split(/[/\\]/).pop() || files[0];
    const action =
      stats.insertions > stats.deletions * 2
        ? "add"
        : stats.deletions > stats.insertions * 2
        ? "remove"
        : "update";
    description = `${action} ${fileName}`;
  } else if (files.length <= 3) {
    description = `update ${files
      .map((f) => f.split(/[/\\]/).pop())
      .join(", ")}`;
  } else {
    description = `update ${files.length} files`;
  }

  return formatCommitMessage(type, description, {
    scope,
    emoji: options.emoji,
    breaking: options.breaking,
  });
};

/**
 * Execute git commit with the given message
 */
export const executeCommit = (
  message: string
): { success: boolean; error?: string } => {
  try {
    // Escape double quotes in message
    const escapedMessage = message.replace(/"/g, '\\"');
    execSync(`git commit -m "${escapedMessage}"`, {
      encoding: "utf-8",
      stdio: "pipe",
    });
    return { success: true };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
};

/**
 * Get current branch name
 */
export const getCurrentBranch = (): string => {
  try {
    return execSync("git branch --show-current", { encoding: "utf-8" }).trim();
  } catch {
    return "unknown";
  }
};

/**
 * Get last N commit messages for context
 */
export const getRecentCommits = (count: number = 5): string[] => {
  try {
    const output = execSync(`git log --oneline -${count}`, {
      encoding: "utf-8",
    });
    return output.trim().split("\n").filter(Boolean);
  } catch {
    return [];
  }
};
