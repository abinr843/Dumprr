import React from "react";

type TokenType =
  | "comment"
  | "string"
  | "directive"
  | "keyword"
  | "type"
  | "number"
  | "function"
  | "operator"
  | "plain";

interface Token {
  type: TokenType;
  value: string;
}

const KEYWORDS = new Set([
  "if",
  "else",
  "elif",
  "for",
  "while",
  "do",
  "switch",
  "case",
  "default",
  "break",
  "continue",
  "return",
  "goto",
  "struct",
  "typedef",
  "enum",
  "union",
  "sizeof",
  "const",
  "static",
  "extern",
  "volatile",
  "inline",
  "class",
  "public",
  "private",
  "protected",
  "virtual",
  "override",
  "new",
  "delete",
  "this",
  "try",
  "catch",
  "finally",
  "throw",
  "throws",
  "import",
  "from",
  "export",
  "as",
  "def",
  "lambda",
  "pass",
  "yield",
  "with",
  "async",
  "await",
  "function",
  "let",
  "var",
  "of",
  "in",
  "not",
  "and",
  "or",
  "is",
  "true",
  "false",
  "null",
  "nullptr",
  "None",
  "True",
  "False",
  "SELECT",
  "FROM",
  "WHERE",
  "INSERT",
  "INTO",
  "VALUES",
  "UPDATE",
  "SET",
  "DELETE",
  "CREATE",
  "TABLE",
  "JOIN",
  "LEFT",
  "RIGHT",
  "INNER",
  "ON",
  "GROUP",
  "BY",
  "ORDER",
  "LIMIT",
  "AS",
  "AND",
  "OR",
  "NOT",
  "NULL",
  "select",
  "from",
  "where",
  "insert",
  "into",
  "values",
  "update",
  "set",
  "delete",
  "create",
  "table",
  "join",
  "on",
  "group",
  "by",
  "order",
  "limit",
]);

const TYPES = new Set([
  "void",
  "int",
  "char",
  "short",
  "long",
  "float",
  "double",
  "bool",
  "boolean",
  "signed",
  "unsigned",
  "size_t",
  "string",
  "String",
  "number",
  "any",
  "unknown",
  "never",
  "interface",
  "type",
  "list",
  "dict",
  "tuple",
  "set",
  "str",
  "bytes",
  "INTEGER",
  "VARCHAR",
  "TEXT",
  "BOOLEAN",
  "DATE",
  "TIMESTAMP",
]);

const TOKEN_COLORS: Record<TokenType, string | undefined> = {
  comment: "#64748b",
  string: "#34d399",
  directive: "#f472b6",
  keyword: "#c084fc",
  type: "#38bdf8",
  number: "#fbbf24",
  function: "#60a5fa",
  operator: "#94a3b8",
  plain: undefined,
};

/**
 * Lightweight, XSS-safe tokenizer that preserves every character 1:1
 * so text selection, copying, and browser find-in-page work identically.
 */
export function tokenizeCode(code: string, language: string): Token[] {
  const lang = language.toLowerCase();
  const tokens: Token[] = [];
  let i = 0;
  const len = code.length;

  const pushPlain = (val: string) => {
    if (!val) return;
    const prev = tokens[tokens.length - 1];
    if (prev && prev.type === "plain") {
      prev.value += val;
    } else {
      tokens.push({ type: "plain", value: val });
    }
  };

  while (i < len) {
    const ch = code[i];
    const next = code[i + 1];

    // Line comments: // or # (Python/shell) or -- (SQL)
    if (
      (ch === "/" && next === "/") ||
      (ch === "#" && (lang === "python" || lang === "py")) ||
      (ch === "-" && next === "-" && lang === "sql")
    ) {
      const end = code.indexOf("\n", i);
      const slice = end === -1 ? code.slice(i) : code.slice(i, end);
      tokens.push({ type: "comment", value: slice });
      i += slice.length;
      continue;
    }

    // Block comments: /* ... */
    if (ch === "/" && next === "*") {
      const end = code.indexOf("*/", i + 2);
      const slice = end === -1 ? code.slice(i) : code.slice(i, end + 2);
      tokens.push({ type: "comment", value: slice });
      i += slice.length;
      continue;
    }

    // HTML comments: <!-- ... -->
    if (ch === "<" && code.startsWith("<!--", i)) {
      const end = code.indexOf("-->", i + 4);
      const slice = end === -1 ? code.slice(i) : code.slice(i, end + 3);
      tokens.push({ type: "comment", value: slice });
      i += slice.length;
      continue;
    }

    // C/C++ preprocessor directives (#include, #define, etc.)
    if (ch === "#" && (lang === "c" || lang === "cpp" || i === 0 || code[i - 1] === "\n")) {
      const end = code.indexOf("\n", i);
      const slice = end === -1 ? code.slice(i) : code.slice(i, end);
      tokens.push({ type: "directive", value: slice });
      i += slice.length;
      continue;
    }

    // Strings: "...", '...', `...`
    if (ch === '"' || ch === "'" || ch === "`") {
      const quote = ch;
      let j = i + 1;
      while (j < len) {
        if (code[j] === "\\") {
          j += 2;
          continue;
        }
        if (code[j] === quote) {
          j++;
          break;
        }
        if (code[j] === "\n" && quote !== "`") {
          break;
        }
        j++;
      }
      tokens.push({ type: "string", value: code.slice(i, j) });
      i = j;
      continue;
    }

    // Numbers
    if (/[0-9]/.test(ch) && (i === 0 || !/[A-Za-z0-9_$]/.test(code[i - 1]))) {
      let j = i;
      while (j < len && /[0-9a-fA-FxXbBoO._]/.test(code[j])) {
        j++;
      }
      tokens.push({ type: "number", value: code.slice(i, j) });
      i = j;
      continue;
    }

    // Identifiers / Keywords / Types / Function calls
    if (/[A-Za-z_$]/.test(ch)) {
      let j = i;
      while (j < len && /[A-Za-z0-9_$]/.test(code[j])) {
        j++;
      }
      const word = code.slice(i, j);
      // Look ahead for '(' ignoring spaces
      let k = j;
      while (k < len && code[k] === " ") k++;

      if (KEYWORDS.has(word)) {
        tokens.push({ type: "keyword", value: word });
      } else if (TYPES.has(word)) {
        tokens.push({ type: "type", value: word });
      } else if (code[k] === "(") {
        tokens.push({ type: "function", value: word });
      } else {
        pushPlain(word);
      }
      i = j;
      continue;
    }

    // Operators & brackets
    if (/[+\-*/%=<>!&|^~?:]/.test(ch)) {
      tokens.push({ type: "operator", value: ch });
      i++;
      continue;
    }

    pushPlain(ch);
    i++;
  }

  return tokens;
}

export function HighlightedCode({ code, language }: { code: string; language: string }) {
  const tokens = React.useMemo(() => tokenizeCode(code, language), [code, language]);

  return (
    <>
      {tokens.map((token, idx) => {
        const color = TOKEN_COLORS[token.type];
        if (!color) {
          return <React.Fragment key={idx}>{token.value}</React.Fragment>;
        }
        return (
          <span
            key={idx}
            style={{
              color,
              fontStyle: token.type === "comment" ? "italic" : undefined,
            }}
          >
            {token.value}
          </span>
        );
      })}
    </>
  );
}
