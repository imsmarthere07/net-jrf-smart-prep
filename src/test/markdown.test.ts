import React from 'react';
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { MarkdownRenderer } from '../components/ui/MarkdownRenderer';

describe('MarkdownRenderer — Hindi, English, Streaming & Security', () => {
  it('renders Hindi bold text without literal ** markers', () => {
    const { container } = render(
      React.createElement(MarkdownRenderer, {
        content: '**दिन 1–2 (Concept Clarity):** कमजोर इकाइयों के मुख्य नोट्स का अध्ययन।',
      })
    );
    const strong = container.querySelector('strong');
    expect(strong).not.toBeNull();
    expect(strong?.textContent).toBe('दिन 1–2 (Concept Clarity):');
    expect(container.textContent).not.toContain('**');
  });

  it('renders bold heading + bullet list cleanly', () => {
    const md = `**Political Theory**\n\n- Meaning and scope\n- Justice\n- Liberty\n- Equality`;
    const { container } = render(React.createElement(MarkdownRenderer, { content: md }));
    expect(container.querySelector('strong')?.textContent).toBe('Political Theory');
    const items = container.querySelectorAll('ul li');
    expect(items).toHaveLength(4);
    expect(items[1].textContent).toBe('Justice');
    expect(container.textContent).not.toContain('**');
  });

  it('renders H2 heading and numbered ordered list cleanly', () => {
    const md = `## Revision Plan\n\n1. Revise important concepts.\n2. Solve 20 MCQs.\n3. Review incorrect answers.`;
    const { container } = render(React.createElement(MarkdownRenderer, { content: md }));
    expect(container.querySelector('h2')?.textContent).toBe('Revision Plan');
    const items = container.querySelectorAll('ol li');
    expect(items).toHaveLength(3);
    expect(items[0].textContent).toBe('Revise important concepts.');
  });

  it('renders italic text, inline code, blockquotes, and GFM tables', () => {
    const md = `*Italic text* and \`POSDCORB\`\n\n> Sabr and consistency\n\n| Thinker | Concept |\n| --- | --- |\n| Rawls | Justice |`;
    const { container } = render(React.createElement(MarkdownRenderer, { content: md }));
    expect(container.querySelector('em')?.textContent).toBe('Italic text');
    expect(container.querySelector('code')?.textContent).toBe('POSDCORB');
    expect(container.querySelector('blockquote')?.textContent).toContain('Sabr and consistency');
    expect(container.querySelector('table')).not.toBeNull();
    expect(screen.getByText('Rawls')).toBeInTheDocument();
  });

  it('handles incomplete ** markers safely while streaming', () => {
    const { container } = render(
      React.createElement(MarkdownRenderer, {
        content: '**दिन 1–2 (Concept Clarity)',
        isStreaming: true,
      })
    );
    expect(container.textContent).not.toContain('**');
  });

  it('blocks unsafe javascript: link protocols and does not execute raw HTML', () => {
    const md = `[Click](javascript:alert(1)) <script>alert(1)</script>`;
    const { container } = render(React.createElement(MarkdownRenderer, { content: md }));
    expect(container.querySelector('script')).toBeNull();
    expect(container.querySelector('a')).toBeNull();
  });
});
