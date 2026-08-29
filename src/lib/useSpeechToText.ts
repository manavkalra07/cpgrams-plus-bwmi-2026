"use client";

import { useCallback, useRef, useState } from "react";

type SpeechRecognitionLike = {
  lang: string;
  interimResults: boolean;
  onstart: (() => void) | null;
  onend: (() => void) | null;
  onerror: (() => void) | null;
  onresult:
    | ((event: {
        results: ArrayLike<ArrayLike<{ transcript: string }>>;
      }) => void)
    | null;
  start: () => void;
  stop: () => void;
};

type SpeechRecognitionConstructor = new () => SpeechRecognitionLike;

const DEFAULT_LANG = "en-IN";

export function useSpeechToText(
  onTranscript: (transcript: string) => void,
  language = DEFAULT_LANG,
) {
  const [isListening, setIsListening] = useState(false);
  const [isSupported, setIsSupported] = useState(true);

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);

  const stop = useCallback(() => {
    const recognition = recognitionRef.current;

    if (!recognition) {
      setIsListening(false);
      return;
    }

    // Clear the ref immediately.
    // This allows the next click to create a fresh recognition instance.
    recognitionRef.current = null;
    setIsListening(false);

    try {
      recognition.stop();
    } catch {
      // Recognition may already have ended.
    }
  }, []);

  const start = useCallback(() => {
    const speechWindow = window as Window & {
      SpeechRecognition?: SpeechRecognitionConstructor;
      webkitSpeechRecognition?: SpeechRecognitionConstructor;
    };

    const SpeechRecognition =
      speechWindow.SpeechRecognition ||
      speechWindow.webkitSpeechRecognition;

    if (!SpeechRecognition) {
      setIsSupported(false);
      return;
    }

    setIsSupported(true);

    const recognition = new SpeechRecognition();

    recognition.lang = language;
    recognition.interimResults = false;

    // Store the NEW recognition instance.
    recognitionRef.current = recognition;

    recognition.onstart = () => {
      // Only update state if this is still the active instance.
      if (recognitionRef.current === recognition) {
        setIsListening(true);
      }
    };

    recognition.onend = () => {
      // IMPORTANT:
      // An old recognition session must never clear a newer session.
      if (recognitionRef.current === recognition) {
        recognitionRef.current = null;
        setIsListening(false);
      }
    };

    recognition.onerror = () => {
      if (recognitionRef.current === recognition) {
        recognitionRef.current = null;
        setIsListening(false);
      }
    };

    recognition.onresult = (event) => {
      // Ignore results from an old/stale recognition instance.
      if (recognitionRef.current !== recognition) {
        return;
      }

      const result = event.results[0]?.[0];

      if (result?.transcript) {
        onTranscript(result.transcript);
      }
    };

    try {
      recognition.start();
    } catch {
      // If the browser rejects start(), clean up this instance.
      if (recognitionRef.current === recognition) {
        recognitionRef.current = null;
        setIsListening(false);
      }
    }
  }, [language, onTranscript]);

  const toggle = useCallback(() => {
    if (recognitionRef.current) {
      stop();
    } else {
      start();
    }
  }, [start, stop]);

  return {
    isListening,
    isSupported,
    toggle,
    start,
    stop,
  };
}