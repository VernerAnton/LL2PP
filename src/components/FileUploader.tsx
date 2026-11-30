import { useState, DragEvent } from 'react';
import type { ParseMode } from '../types';
import { expandSelection, isZip } from '../services/zipService';

interface FileUploaderProps {
  onFileSelect: (files: File[]) => void;
  theme: 'light' | 'dark';
  disabled?: boolean;
  parseMode: ParseMode;
  /** false: don't show the picked files here (the page lists them itself); each pick then just adds */
  showSelection?: boolean;
}

export function FileUploader({ onFileSelect, theme, disabled = false, parseMode, showSelection = true }: FileUploaderProps) {
  const [isDragging, setIsDragging] = useState(false);
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [unzipping, setUnzipping] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const allowMultiple = parseMode === 'individual';

  const handleDragOver = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    if (!disabled) setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  /** PDFs are used as they are; zips are unzipped here in the browser and their PDFs used */
  const handleFiles = async (files: File[]) => {
    if (disabled || files.length === 0) return;
    setNotice(null);
    let pdfs: File[];
    let skipped: string[];
    try {
      setUnzipping(files.some(isZip));
      ({ pdfs, skipped } = await expandSelection(files));
    } catch (e) {
      setNotice(e instanceof Error ? e.message : String(e));
      return;
    } finally {
      setUnzipping(false);
    }

    if (pdfs.length === 0) {
      setNotice(skipped.length ? `No PDF files found. Skipped: ${skipped.join(', ')}` : 'Please upload PDF files or a zip of PDFs');
      return;
    }
    const filesToSelect = allowMultiple ? pdfs : [pdfs[0]];
    const notes: string[] = [];
    if (!allowMultiple && pdfs.length > 1) notes.push(`Longlist mode uses one PDF: using ${pdfs[0].name} (${pdfs.length} found)`);
    if (skipped.length) notes.push(`Skipped: ${skipped.join(', ')}`);
    setNotice(notes.length ? notes.join('. ') : null);
    if (showSelection) setSelectedFiles(filesToSelect);
    onFileSelect(filesToSelect);
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    void handleFiles(Array.from(e.dataTransfer.files));
  };

  const handleFileInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    void handleFiles(Array.from(e.target.files ?? []));
    e.target.value = ''; // so picking the same file again still registers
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
      opacity: disabled ? 0.6 : 1
    }}>
      <div style={{
        fontSize: '0.875rem',
        fontWeight: 'bold',
        marginBottom: '1rem',
        letterSpacing: '0.1em',
        color: textColor
      }}>
        [ UPLOAD CV PDF ]
      </div>

      <div
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        style={{
          border: `2px dashed ${borderColor}`,
          padding: '3rem 2rem',
          textAlign: 'center',
          cursor: disabled ? 'not-allowed' : 'pointer',
          background: isDragging ? (theme === 'dark' ? '#333' : '#f0f0f0') : 'transparent',
          transition: 'background 0.2s',
          position: 'relative'
        }}
      >
        <input
          type="file"
          accept=".pdf,.zip,application/pdf,application/zip"
          multiple={allowMultiple}
          onChange={handleFileInput}
          disabled={disabled}
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            width: '100%',
            height: '100%',
            opacity: 0,
            cursor: disabled ? 'not-allowed' : 'pointer'
          }}
        />

        <div style={{
          fontSize: '2rem',
          marginBottom: '1rem',
          pointerEvents: 'none'
        }}>
          📄
        </div>

        {selectedFiles.length > 0 && !unzipping ? (
          <>
            <div style={{
              fontWeight: 'bold',
              marginBottom: '0.5rem',
              color: textColor,
              pointerEvents: 'none'
            }}>
              {selectedFiles.length === 1
                ? `✓ ${selectedFiles[0].name}`
                : `✓ ${selectedFiles.length} files selected`
              }
            </div>
            <div style={{
              fontSize: '0.75rem',
              opacity: 0.7,
              color: textColor,
              pointerEvents: 'none'
            }}>
              {selectedFiles.length === 1
                ? `${(selectedFiles[0].size / 1024 / 1024).toFixed(2)} MB`
                : `${selectedFiles.map(f => f.name).join(', ')}`
              }
            </div>
          </>
        ) : (
          <>
            <div style={{
              fontWeight: 'bold',
              marginBottom: '0.5rem',
              color: textColor,
              pointerEvents: 'none'
            }}>
              {unzipping ? 'Unzipping…' : allowMultiple ? 'Drag & drop PDF files (or a zip) here' : 'Drag & drop the PDF (or a zip) here'}
            </div>
            <div style={{
              fontSize: '0.75rem',
              opacity: 0.7,
              color: textColor,
              pointerEvents: 'none'
            }}>
              or click to browse
            </div>
          </>
        )}
      </div>

      <div style={{
        fontSize: '0.75rem',
        opacity: 0.6,
        marginTop: '0.5rem',
        color: textColor
      }}>
        {allowMultiple
          ? 'Upload one or more PDF files, or zips of PDFs: they are unzipped on this computer (Individual mode)'
          : 'Upload one PDF file, or a zip containing it (Longlist mode)'
        }
      </div>
      {notice && (
        <div data-testid="upload-notice" style={{ fontSize: '0.75rem', marginTop: '0.5rem', color: '#ff6b6b' }}>
          {notice}
        </div>
      )}
    </div>
  );
}
