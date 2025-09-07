import { FileNode, ChatMessage, GeminiCodeResponse } from '../types';

// The URL of your new Python FastAPI backend
const BACKEND_URL = 'http://127.0.0.1:5001/generate';

export const generateCodeFromPrompt = async (
  existingFiles: FileNode[],
  fullChatHistory: ChatMessage[]
): Promise<GeminiCodeResponse> => {
  try {
    const response = await fetch(BACKEND_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      // The body now matches the Pydantic model in your FastAPI app
      body: JSON.stringify({
        existing_files: existingFiles,
        chat_history: fullChatHistory,
      }),
    });

    if (!response.ok) {
      // FastAPI sends error details in a 'detail' key
      const errorData = await response.json();
      throw new Error(errorData.detail || `Request failed with status ${response.status}`);
    }

    const result = await response.json();

    if (!result || !Array.isArray(result.files) || typeof result.explanation !== 'string') {
      throw new Error("Backend did not return the expected object with 'files' and 'explanation' properties.");
    }

    return result as GeminiCodeResponse;

  } catch (error) {
    console.error("Error communicating with the backend:", error);
    if (error instanceof Error) {
      // Re-throw the error so it can be caught and displayed in the UI
      throw new Error(`Failed to generate code: ${error.message}`);
    }
    throw new Error("An unknown error occurred while generating code.");
  }
};

