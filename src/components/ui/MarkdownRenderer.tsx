import React from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

interface MarkdownRendererProps {
  content: string;
  isStreaming?: boolean;
  className?: string;
}

function sanitizeStreamingMarkdown(raw: string, isStreaming: boolean): string {
  // Normalize Unicode bullet lines (`• item`) into standard Markdown lists (`- item`)
  let text = raw.replace(/^(\s*)•\s+/gm, '$1- ');

  if (!isStreaming) return text;

  // Close or strip dangling unclosed bold/code markers during token streaming
  const boldMatches = text.match(/\*\*/g);
  if (boldMatches && boldMatches.length % 2 === 1) {
    const lastIdx = text.lastIndexOf('**');
    if (lastIdx >= 0) {
      const tail = text.slice(lastIdx + 2);
      text = tail.trim().length === 0 ? text.slice(0, lastIdx) : `${text}**`;
    }
  }

  const fenceMatches = text.match(/```/g);
  if (fenceMatches && fenceMatches.length % 2 === 1) {
    text = `${text}\n\`\`\``;
  }

  return text;
}

function isSafeHref(href?: string): string | undefined {
  if (!href) return undefined;
  const trimmed = href.trim();
  if (/^(https?:\/\/|mailto:)/i.test(trimmed)) {
    return trimmed;
  }
  return undefined;
}

export const MarkdownRenderer: React.FC<MarkdownRendererProps> = ({
  content,
  isStreaming = false,
  className = '',
}) => {
  const prepared = sanitizeStreamingMarkdown(content, isStreaming);

  return (
    <div className={`text-xs sm:text-sm leading-relaxed break-words space-y-2 ${className}`}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        urlTransform={(url) => isSafeHref(url) || ''}
        components={{
          h1: ({ children }) => (
            <h1 className="font-heading text-base sm:text-lg font-bold text-[#18243D] mt-2 mb-1">
              {children}
            </h1>
          ),
          h2: ({ children }) => (
            <h2 className="font-heading text-sm sm:text-base font-bold text-[#0A1F44] mt-2.5 mb-1">
              {children}
            </h2>
          ),
          h3: ({ children }) => (
            <h3 className="font-heading text-xs sm:text-sm font-bold text-[#18243D] mt-2 mb-1">
              {children}
            </h3>
          ),
          p: ({ children }) => <p className="leading-relaxed">{children}</p>,
          strong: ({ children }) => <strong className="font-semibold text-[#18243D]">{children}</strong>,
          em: ({ children }) => <em className="italic">{children}</em>,
          ul: ({ children }) => <ul className="list-disc pl-5 space-y-1 my-1">{children}</ul>,
          ol: ({ children }) => <ol className="list-decimal pl-5 space-y-1 my-1">{children}</ol>,
          li: ({ children }) => <li className="leading-relaxed">{children}</li>,
          blockquote: ({ children }) => (
            <blockquote className="border-l-4 border-[#C7A45A] pl-3 py-1 my-2 bg-[#E9E3F7]/30 rounded-r-lg italic text-[#18243D]/85">
              {children}
            </blockquote>
          ),
          hr: () => <hr className="my-3 border-[#18243D]/15" />,
          a: ({ href, children }) => {
            const safe = isSafeHref(href);
            if (!safe) return <span>{children}</span>;
            return (
              <a
                href={safe}
                target="_blank"
                rel="noopener noreferrer"
                className="text-[#0A1F44] underline font-medium hover:text-[#00AEEF]"
              >
                {children}
              </a>
            );
          },
          code: ({ className: codeClass, children }) => {
            const isBlock = Boolean(codeClass && codeClass.includes('language-'));
            if (isBlock) {
              return (
                <pre className="overflow-x-auto p-3 rounded-xl bg-[#18243D] text-white text-xs font-mono my-2">
                  <code>{children}</code>
                </pre>
              );
            }
            return (
              <code className="px-1.5 py-0.5 rounded bg-[#E9E3F7]/70 text-[11px] font-mono text-[#18243D]">
                {children}
              </code>
            );
          },
          table: ({ children }) => (
            <div className="overflow-x-auto my-2 rounded-xl border border-[#18243D]/15">
              <table className="w-full text-xs text-left border-collapse">{children}</table>
            </div>
          ),
          thead: ({ children }) => <thead className="bg-[#18243D] text-white">{children}</thead>,
          th: ({ children }) => <th className="px-3 py-2 font-semibold whitespace-nowrap">{children}</th>,
          td: ({ children }) => <td className="px-3 py-2 border-t border-[#18243D]/10">{children}</td>,
        }}
      >
        {prepared}
      </ReactMarkdown>
    </div>
  );
};
