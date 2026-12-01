import { useEffect, useRef, useState } from 'react';
import type { CandidateData, ActualTheme } from '../types';
import type { Client } from '../shared/apiTypes';
import { SlideGenerator, type BackgroundImage } from '../services/slideGenerator';
import { backgroundDataUrl, useDesign } from '../services/designService';
import { BUILT_IN_BACKGROUNDS, SLIDE_KINDS, type SlideKind } from '../shared/design';
import { deckFileName, defaultLogoPlacement } from '../services/firstSlide';
import { logoDataUrl } from '../services/clientsService';

interface GenerateButtonProps {
  candidates: CandidateData[];
  /** For the first slide */
  position: string;
  client: Client | null;
  theme: ActualTheme;
  /** Called after a deck was generated and downloaded */
  onGenerated?: () => void;
  /** Pre-filled in the file name pop-up */
  suggestedName: string;
}

export function GenerateButton({ candidates, position, client, theme, onGenerated, suggestedName }: GenerateButtonProps) {
  const [isGenerating, setIsGenerating] = useState(false);
  // The file name pop-up: null = closed, otherwise the name being typed
  const [nameDraft, setNameDraft] = useState<string | null>(null);
  const design = useDesign();

  const handleGenerate = async (typedName: string) => {
    if (candidates.length === 0) return;
    setNameDraft(null);

    setIsGenerating(true);
    try {
      let logo;
      if (client?.hasLogo && client.logoWidthPx && client.logoHeightPx) {
        logo = {
          dataUrl: await logoDataUrl(client),
          placement: client.placement ?? defaultLogoPlacement(design.firstSlide.logoArea, client.logoWidthPx, client.logoHeightPx),
        };
      }
      // Built-in backgrounds are files served with the app; uploaded ones are embedded as data
      const backgrounds = {} as Record<SlideKind, BackgroundImage>;
      for (const kind of SLIDE_KINDS) {
        backgrounds[kind] =
          design.backgrounds[kind] === null ? { path: BUILT_IN_BACKGROUNDS[kind] } : { data: await backgroundDataUrl(design, kind) };
      }
      const result = await SlideGenerator.generate(
        candidates,
        { position, logo },
        { design, backgrounds },
        deckFileName(typedName, suggestedName)
      );
      if (!result.success) alert(`Error generating slides: ${result.error}`);
      else onGenerated?.();
    } catch (error) {
      alert(`Error generating slides: ${error instanceof Error ? error.message : String(error)}`);
    } finally {
      setIsGenerating(false);
    }
  };

  const borderColor = theme === 'dark' ? '#e0e0e0' : '#2a2a2a';
  const bgColor = theme === 'dark' ? '#2a2a2a' : '#fefdfb';
  const textColor = theme === 'dark' ? '#e0e0e0' : '#2a2a2a';

  return (
    <div style={{
      padding: '1.5rem',
      border: `2px solid ${borderColor}`,
      background: bgColor,
      boxShadow: `4px 4px 0px ${borderColor}`,
      marginBottom: '1.5rem',
      textAlign: 'center'
    }}>
      <button
        onClick={() => setNameDraft(suggestedName)}
        disabled={isGenerating || candidates.length === 0}
        style={{
          padding: '1rem 2rem',
          background: textColor, // Inverted for emphasis
          border: `2px solid ${borderColor}`,
          color: bgColor,
          fontFamily: 'Courier New, monospace',
          fontWeight: 'bold',
          cursor: isGenerating ? 'wait' : 'pointer',
          letterSpacing: '0.1em',
          fontSize: '1rem',
          boxShadow: `2px 2px 0px ${borderColor}`,
          opacity: isGenerating ? 0.7 : 1
        }}
      >
        {isGenerating ? '[ ⏳ GENERATING... ]' : '[ 💾 DOWNLOAD .PPTX ]'}
      </button>
      <div style={{
        fontSize: '0.75rem',
        opacity: 0.6,
        marginTop: '0.5rem',
        color: textColor
      }}>
        Compatible with PowerPoint, LibreOffice & Google Slides
      </div>

      {nameDraft !== null && (
        <FileNameDialog
          value={nameDraft}
          onChange={setNameDraft}
          onDownload={() => void handleGenerate(nameDraft)}
          onCancel={() => setNameDraft(null)}
          theme={theme}
        />
      )}
    </div>
  );
}

/** Pop-up asking for the file name (optional: the suggestion is used as it is) */
function FileNameDialog({
  value,
  onChange,
  onDownload,
  onCancel,
  theme,
}: {
  value: string;
  onChange: (value: string) => void;
  onDownload: () => void;
  onCancel: () => void;
  theme: ActualTheme;
}) {
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    input.current?.focus();
    input.current?.select();
  }, []);

  const borderColor = theme === 'dark' ? '#e0e0e0' : '#2a2a2a';
  const bgColor = theme === 'dark' ? '#2a2a2a' : '#fefdfb';
  const textColor = theme === 'dark' ? '#e0e0e0' : '#2a2a2a';
  const button = (primary: boolean) =>
    ({
      padding: '0.5rem 1rem',
      background: primary ? textColor : 'none',
      border: `2px solid ${borderColor}`,
      color: primary ? bgColor : textColor,
      fontFamily: 'Courier New, monospace',
      fontWeight: 'bold',
      cursor: 'pointer',
      letterSpacing: '0.1em',
      fontSize: '0.75rem',
    }) as const;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Name the file"
      onClick={(e) => e.target === e.currentTarget && onCancel()}
      style={{ position: 'fixed', inset: 0, background: 'rgba(0, 0, 0, 0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem', zIndex: 900, textAlign: 'left' }}
    >
      <div style={{ width: '100%', maxWidth: 520, padding: '1.5rem', border: `2px solid ${borderColor}`, background: bgColor, boxShadow: `4px 4px 0px ${borderColor}`, color: textColor }}>
        <div style={{ fontSize: '0.875rem', fontWeight: 'bold', letterSpacing: '0.1em', marginBottom: '1rem' }}>[ 💾 NAME THE FILE ]</div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
          <input
            ref={input}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') onDownload();
              if (e.key === 'Escape') onCancel();
            }}
            aria-label="File name"
            style={{ flex: 1, minWidth: 0, padding: '0.5rem 0.75rem', border: `2px solid ${borderColor}`, background: theme === 'dark' ? '#1a1a1a' : '#fff', color: textColor, fontFamily: 'Courier New, monospace', fontSize: '0.875rem' }}
          />
          <span style={{ fontSize: '0.875rem', opacity: 0.7 }}>.pptx</span>
        </div>
        <div style={{ fontSize: '0.65rem', opacity: 0.6, marginTop: '0.5rem' }}>Optional: keep the suggestion or type your own.</div>
        <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'flex-end', marginTop: '1.25rem' }}>
          <button onClick={onCancel} style={button(false)}>
            [ CANCEL ]
          </button>
          <button onClick={onDownload} style={button(true)}>
            [ DOWNLOAD ]
          </button>
        </div>
      </div>
    </div>
  );
}
