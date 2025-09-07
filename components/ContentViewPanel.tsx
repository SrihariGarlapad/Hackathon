
import React, { useMemo } from 'react';
import { FileNode, ViewMode } from '../types';
import { draggabilityScript } from '../services/draggability';

interface ContentViewPanelProps {
  viewMode: ViewMode;
  files: FileNode[];
  selectedFile: FileNode | null;
}

const buildPreviewHtml = (files: FileNode[]): string => {
  const htmlFile = files.find(f => f.name.endsWith('.html'));
  if (!htmlFile) {
    return '<html><body><h1 style="font-family: sans-serif; color: #333;">No index.html file found.</h1></body></html>';
  }

  let htmlContent = htmlFile.content;

  // Inline CSS
  const cssFiles = files.filter(f => f.name.endsWith('.css'));
  const styleTags = cssFiles.map(f => `<style>${f.content}</style>`).join('\n');
  htmlContent = htmlContent.replace('</head>', `${styleTags}</head>`);

  // Inline JS
  const jsFiles = files.filter(f => f.name.endsWith('.js'));
  const scriptTags = jsFiles.map(f => `<script>${f.content}</script>`).join('\n');
  
  // Inject our draggability script after all other content
  const draggabilityTag = `<script>${draggabilityScript}</script>`;

  htmlContent = htmlContent.replace('</body>', `${scriptTags}${draggabilityTag}</body>`);
  
  // Remove external script/link tags as we have inlined them
  htmlContent = htmlContent.replace(/<link\s+rel="stylesheet"\s+href=".*?\.css">/g, '');
  htmlContent = htmlContent.replace(/<script\s+src=".*?\.js"\s*(defer|async)*><\/script>/g, '');

  return htmlContent;
};

const WelcomeScreen: React.FC = () => (
    <div className="flex flex-col items-center justify-center h-full text-center text-gray-500 p-8 grid-background">
        <h2 className="text-2xl font-semibold text-gray-700 mb-2">Welcome to the Content Viewer</h2>
        <p>Your generated code and website preview will appear here.</p>
        <p className="mt-4">Use the chat on the left to tell Gemini what you want to build.</p>
    </div>
);

const ContentViewPanel: React.FC<ContentViewPanelProps> = ({ viewMode, files, selectedFile }) => {
  const previewHtml = useMemo(() => {
      // Only enable draggability in preview mode
      return viewMode === 'preview' ? buildPreviewHtml(files) : buildPreviewHtml(files).replace(draggabilityScript, '');
  }, [files, viewMode]);

  if (files.length === 0) {
      return <WelcomeScreen />;
  }

  return (
    <div className="flex-1 flex flex-col bg-white overflow-hidden h-full">
      {viewMode === 'code' && selectedFile && (
          <>
            <div className="flex-shrink-0 p-3 bg-gray-100 border-b border-gray-200">
                <p className="text-sm font-mono text-gray-600">{selectedFile.name}</p>
            </div>
            <div className="flex-1 overflow-auto bg-[#1e1e1e]">
                <pre className="p-4 text-sm text-gray-200">
                <code className="font-mono">{selectedFile.content}</code>
                </pre>
            </div>
          </>
      )}
      {viewMode === 'preview' && (
        <iframe
          key={previewHtml} // Force re-mount on content change to ensure script re-runs
          srcDoc={previewHtml}
          title="Website Preview"
          className="w-full h-full border-0 bg-white"
          sandbox="allow-scripts allow-same-origin"
        />
      )}
    </div>
  );
};

export default ContentViewPanel;