import React, { useState, useCallback, useMemo, useEffect } from 'react';
import { ChatMessage, FileNode, UploadedFile, ViewMode } from './types';
import { generateCodeFromPrompt } from './services/geminiService';
import ChatPanel from './components/ChatPanel';
import CodePreviewToggle from './components/CodePreviewToggle';
import FileExplorerPanel from './components/FileExplorerPanel';
import ContentViewPanel from './components/ContentViewPanel';
import { LogoIcon } from './components/icons/LogoIcon';
import Resizer from './components/Resizer';

const App: React.FC = () => {
  const [viewMode, setViewMode] = useState<ViewMode>('code');
  const [isMiddleColumnVisible, setIsMiddleColumnVisible] = useState(true);
  const [files, setFiles] = useState<FileNode[]>([]);
  const [selectedFileName, setSelectedFileName] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([
    { role: 'model', text: 'Hello! Describe the website you want to build. You can also upload a wireframe.' },
  ]);
  const [isLoading, setIsLoading] = useState(false);
  const [leftPanelWidth, setLeftPanelWidth] = useState(Math.min(500, window.innerWidth * 0.33));
  const [middlePanelWidth, setMiddlePanelWidth] = useState(256);

  const sanitizeFiles = (files: any): FileNode[] => {
    if (!Array.isArray(files)) return [];
    return files.filter(
      (file): file is FileNode => 
        file && typeof file.name === 'string' && typeof file.content !== 'undefined'
    );
  };

  const handleToggleViewMode = useCallback((mode: ViewMode) => {
    setViewMode(mode);
    setIsMiddleColumnVisible(mode === 'code');
  }, []);

  const handleSendPrompt = useCallback(async (prompt: string, imageFile: UploadedFile | null) => {
     if (!prompt && !imageFile) return;
    setIsLoading(true);
    const userMessage: ChatMessage = { role: 'user', text: prompt };
    if (imageFile) {
      userMessage.image = `data:${imageFile.type};base64,${imageFile.base64}`;
    }
    const updatedMessages = [...messages, userMessage];
    setMessages(updatedMessages);
    try {
      const response = await generateCodeFromPrompt(files, updatedMessages);
      const sanitizedFiles = sanitizeFiles(response.files);
      setFiles(sanitizedFiles);
      const newFileNames = new Set(sanitizedFiles.map(f => f.name));
      if (!selectedFileName || !newFileNames.has(selectedFileName)) {
          setSelectedFileName(sanitizedFiles[0]?.name || null);
      }
      setMessages(prev => [...prev, { role: 'model', text: response.explanation }]);
      if (sanitizedFiles.length > 0) {
        setViewMode('code');
        setIsMiddleColumnVisible(true);
      }
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'An unknown error occurred.';
      setMessages(prev => [...prev, { role: 'error', text: `Error: ${errorMessage}` }]);
    } finally {
      setIsLoading(false);
    }
  }, [files, messages, selectedFileName]);

  const handleSilentPrompt = useCallback(async (prompt: string) => {
    if (!prompt) return;
    setIsLoading(true);
    const userMessage: ChatMessage = { role: 'user', text: prompt };
    const historyForAI = [...messages, userMessage];
    try {
        const response = await generateCodeFromPrompt(files, historyForAI);
        const sanitizedFiles = sanitizeFiles(response.files);
        setFiles(sanitizedFiles);
        const newFileNames = new Set(sanitizedFiles.map(f => f.name));
        if (!selectedFileName || !newFileNames.has(selectedFileName)) {
            setSelectedFileName(sanitizedFiles[0]?.name || null);
        }
        setMessages(prev => [...prev, { role: 'model', text: response.explanation }]);
    } catch (error) {
        const errorMessage = error instanceof Error ? error.message : 'An unknown error occurred.';
        setMessages(prev => [...prev, { role: 'error', text: `Error: ${errorMessage}` }]);
    } finally {
        setIsLoading(false);
    }
  }, [files, messages, selectedFileName]);

  useEffect(() => {
    const handleIframeMessage = (event: MessageEvent) => {
        const { type, selector, transform } = event.data;
        if (type === 'element-dragged' && selector && transform) {
            const prompt = `The user dragged the element with CSS selector "${selector}". Please update the CSS to apply the style "transform: ${transform};". IMPORTANT: Only add or modify the 'transform' property for this specific selector, preserving all other styles. If a transform property already exists, update it.`;
            handleSilentPrompt(prompt);
        }
    };
    window.addEventListener('message', handleIframeMessage);
    return () => {
        window.removeEventListener('message', handleIframeMessage);
    };
  }, [handleSilentPrompt]);
  
  const selectedFile = useMemo(() => {
    if (!selectedFileName) return null;
    return files.find(f => f.name === selectedFileName) || null;
  }, [files, selectedFileName]);

  const handleMouseDownLeft = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    document.body.style.cursor = 'col-resize';
    const startX = e.clientX;
    const startWidth = leftPanelWidth;
    const handleMove = (moveEvent: MouseEvent) => {
        const newWidth = startWidth + (moveEvent.clientX - startX);
        const minWidth = 320;
        const maxWidth = window.innerWidth - 300;
        setLeftPanelWidth(Math.max(minWidth, Math.min(newWidth, maxWidth)));
    };
    const handleUp = () => {
        document.body.style.cursor = '';
        window.removeEventListener('mousemove', handleMove);
        window.removeEventListener('mouseup', handleUp);
    };
    window.addEventListener('mousemove', handleMove);
    window.addEventListener('mouseup', handleUp);
  }, [leftPanelWidth]);

  const handleMouseDownMiddle = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    document.body.style.cursor = 'col-resize';
    const startX = e.clientX;
    const startWidth = middlePanelWidth;
    const handleMove = (moveEvent: MouseEvent) => {
        const newWidth = startWidth + (moveEvent.clientX - startX);
        const minWidth = 150;
        const maxWidth = window.innerWidth - leftPanelWidth - 200;
        setMiddlePanelWidth(Math.max(minWidth, Math.min(newWidth, maxWidth)));
    };
    const handleUp = () => {
        document.body.style.cursor = '';
        window.removeEventListener('mousemove', handleMove);
        window.removeEventListener('mouseup', handleUp);
    };
    window.addEventListener('mousemove', handleMove);
    window.addEventListener('mouseup', handleUp);
  }, [middlePanelWidth, leftPanelWidth]);

  return (
    <div className="flex h-screen bg-slate-50 text-gray-800 font-sans overflow-hidden">
      {/* Left Column: Chat */}
      <aside 
        style={{ width: `${leftPanelWidth}px` }}
        // The `h-full` class ensures the aside takes up the full height of its parent (h-screen on the main div)
        // This is crucial for the flex layout to work correctly.
        className="flex flex-col bg-white p-4 flex-shrink-0 border-r border-gray-200 shadow-md h-full"
      >
        <div className="flex items-center mb-4 pb-4 border-b border-gray-200">
          <LogoIcon className="h-8 w-8 text-indigo-500 mr-3" />
          <h1 className="text-xl font-bold text-gray-900">UIX AI Builder</h1>
        </div>
        {/* `ChatPanel` needs to be placed within a flex container that allows it to grow. */}
        {/* The `flex-1` class here ensures the ChatPanel itself will expand to fill the remaining vertical space */}
        <div className="flex-1 min-h-0">
          <ChatPanel 
              messages={messages} 
              onSendPrompt={handleSendPrompt} 
              isLoading={isLoading} 
              hasFiles={files.length > 0}
          />
        </div>
      </aside>

      <Resizer onMouseDown={handleMouseDownLeft} />

      {/* Middle & Right Columns */}
      <main className="flex-1 flex flex-col min-w-0">
        <div className="flex-shrink-0 p-3 bg-white border-b border-gray-200 flex justify-center shadow-sm">
            <CodePreviewToggle viewMode={viewMode} onToggle={handleToggleViewMode} />
        </div>
        
        <div className="flex flex-1 overflow-hidden">
            {isMiddleColumnVisible && (
              <>
                <nav 
                    style={{ width: `${middlePanelWidth}px`}}
                    className="bg-slate-50 overflow-y-auto flex-shrink-0 border-r border-gray-200"
                >
                    <FileExplorerPanel
                        files={files}
                        selectedFile={selectedFile}
                        onSelectFile={(file) => setSelectedFileName(file.name)}
                    />
                </nav>
                <Resizer onMouseDown={handleMouseDownMiddle} />
              </>
            )}
            <div className="flex-1 flex flex-col bg-white min-w-0">
              <ContentViewPanel
                viewMode={viewMode}
                files={files}
                selectedFile={selectedFile}
              />
            </div>
        </div>
      </main>
    </div>
  );
};

export default App;