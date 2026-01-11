'use client';

import { useEffect, useState } from 'react';
import WebApp from '@twa-dev/sdk';
import styles from './page.module.css';

const MODELS = [
  { id: 'nano-banana-pro', label: '🎨 Nano Banana Pro' },
  { id: 'seedream', label: '🌙 Seedream' },
  { id: 'flux', label: '⚡ Flux' },
  { id: 'gpt-image-1.5', label: '🤖 GPT Image 1.5' },
  { id: 'z-image', label: '✨ Z-Image' }
];

const RESOLUTIONS = [
  { id: 'square', label: '1:1 (1024×1024)', width: 1024, height: 1024 },
  { id: 'portrait', label: '2:3 (1024×1536)', width: 1024, height: 1536 },
  { id: 'landscape', label: '3:2 (1536×1024)', width: 1536, height: 1024 },
  { id: 'wide', label: '16:9 (1024×576)', width: 1024, height: 576 }
];

type HistoryItem = {
  id: string;
  prompt: string;
  model: string;
  resolution: string;
  urls: string[];
  createdAt: string;
  mode: 'txt2img' | 'img2img';
  imageUrl?: string;
};

const HISTORY_KEY = 'kie_tg_miniapp_history';

export default function Home() {
  const [prompt, setPrompt] = useState('');
  const [model, setModel] = useState('flux');
  const [resolution, setResolution] = useState('square');
  const [mode, setMode] = useState<'txt2img' | 'img2img'>('txt2img');
  const [imageUrl, setImageUrl] = useState('');

  const [loading, setLoading] = useState(false);
  const [localProgress, setLocalProgress] = useState(0);
  const [imageUrls, setImageUrls] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);

  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [showHistory, setShowHistory] = useState(false);

  // Initialize WebApp
  useEffect(() => {
    try {
      WebApp.ready();
      WebApp.expand();
      WebApp.enableClosingConfirmation();

      WebApp.MainButton.setText('Генерировать');
      WebApp.MainButton.onClick(handleGenerate);
      WebApp.MainButton.show();
    } catch (e) {
      console.warn('Telegram WebApp not available', e);
    }

    return () => {
      try {
        WebApp.MainButton.offClick(handleGenerate);
      } catch {
        // ignore
      }
    };
  }, []);

  // Load history on mount
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const raw = window.localStorage.getItem(HISTORY_KEY);
    if (raw) {
      try {
        setHistory(JSON.parse(raw));
      } catch {
        // ignore
      }
    }
  }, []);

  const appendToHistory = (item: Omit<HistoryItem, 'id'>) => {
    setHistory(prev => {
      const next: HistoryItem[] = [
        { id: crypto.randomUUID(), ...item },
        ...prev
      ].slice(0, 30); // limit to 30 items
      if (typeof window !== 'undefined') {
        window.localStorage.setItem(HISTORY_KEY, JSON.stringify(next));
      }
      return next;
    });
  };

  const handleGenerate = async () => {
    if (!prompt.trim()) {
      setError('Введите промпт');
      return;
    }

    if (mode === 'img2img' && !imageUrl.trim()) {
      setError('Укажите URL исходного изображения');
      return;
    }

    const selectedRes = RESOLUTIONS.find(r => r.id === resolution) || RESOLUTIONS[0];

    setLoading(true);
    setError(null);
    setImageUrls([]);
    setLocalProgress(0);

    try {
      WebApp.MainButton.setParams({
        is_active: false,
        is_progress_visible: true
      });

      // Fake progress
      let progress = 0;
      const timer = setInterval(() => {
        progress = Math.min(progress + Math.random() * 15, 85);
        setLocalProgress(Math.floor(progress));
      }, 400);

      const endpoint =
        mode === 'txt2img' ? '/api/generate' : '/api/image-to-image';

      const body =
        mode === 'txt2img'
          ? {
              prompt,
              model,
              width: selectedRes.width,
              height: selectedRes.height
            }
          : {
              prompt,
              model,
              imageUrl,
              width: selectedRes.width,
              height: selectedRes.height
            };

      const res = await fetch(
        `${process.env.NEXT_PUBLIC_BACKEND_URL}${endpoint}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body)
        }
      );

      clearInterval(timer);
      setLocalProgress(100);

      if (!res.ok) {
        const errorData = await res.json();
        throw new Error(errorData.details || errorData.error || 'Request failed');
      }

      const data = await res.json();

      if (!data.images || data.images.length === 0) {
        throw new Error('Пустой ответ от API');
      }

      setImageUrls(data.images);
      appendToHistory({
        prompt,
        model,
        resolution,
        urls: data.images,
        createdAt: new Date().toISOString(),
        mode,
        imageUrl: mode === 'img2img' ? imageUrl : undefined
      });

      setPrompt('');
      setImageUrl('');
    } catch (e: any) {
      console.error(e);
      setError(e.message || 'Ошибка генерации');
    } finally {
      setLoading(false);
      setLocalProgress(0);
      WebApp.MainButton.setParams({
        is_active: true,
        is_progress_visible: false
      });
    }
  };

  const handleClearHistory = () => {
    setHistory([]);
    if (typeof window !== 'undefined') {
      window.localStorage.removeItem(HISTORY_KEY);
    }
  };

  const copyToClipboard = (url: string) => {
    navigator.clipboard.writeText(url);
    WebApp.showPopup({
      title: 'Скопировано',
      message: 'URL скопирована в буфер обмена',
      buttons: [{ id: 'ok', type: 'ok' }]
    });
  };

  return (
    <main className={styles.main}>
      <div className={styles.container}>
        <header className={styles.header}>
          <h1>🎨 Kie.ai Generator</h1>
          <p>Генерируй изображения через AI</p>
        </header>

        {/* Mode Switcher */}
        <div className={styles.modeSwitcher}>
          <button
            onClick={() => setMode('txt2img')}
            className={`${styles.modeBtn} ${mode === 'txt2img' ? styles.active : ''}`}
          >
            📝 Text→Image
          </button>
          <button
            onClick={() => setMode('img2img')}
            className={`${styles.modeBtn} ${mode === 'img2img' ? styles.active : ''}`}
          >
            🖼️ Image→Image
          </button>
        </div>

        {/* Input Section */}
        <div className={styles.formSection}>
          <label className={styles.label}>Промпт (описание)</label>
          <textarea
            value={prompt}
            onChange={e => setPrompt(e.target.value)}
            rows={4}
            className={styles.textarea}
            placeholder="Например: красивый кибернетический город ночью, неон, высокая детализация..."
            disabled={loading}
          />

          <label className={styles.label}>Модель</label>
          <select
            value={model}
            onChange={e => setModel(e.target.value)}
            className={styles.select}
            disabled={loading}
          >
            {MODELS.map(m => (
              <option key={m.id} value={m.id}>
                {m.label}
              </option>
            ))}
          </select>

          <label className={styles.label}>Разрешение</label>
          <select
            value={resolution}
            onChange={e => setResolution(e.target.value)}
            className={styles.select}
            disabled={loading}
          >
            {RESOLUTIONS.map(r => (
              <option key={r.id} value={r.id}>
                {r.label}
              </option>
            ))}
          </select>

          {mode === 'img2img' && (
            <>
              <label className={styles.label}>URL исходного изображения</label>
              <input
                value={imageUrl}
                onChange={e => setImageUrl(e.target.value)}
                placeholder="https://example.com/image.jpg"
                className={styles.input}
                disabled={loading}
              />
            </>
          )}
        </div>

        {/* Progress Bar */}
        {loading && (
          <div className={styles.progressContainer}>
            <div className={styles.progressBar}>
              <div
                className={styles.progressFill}
                style={{ width: `${localProgress}%` }}
              />
            </div>
            <p className={styles.progressText}>{localProgress}%</p>
          </div>
        )}

        {/* Error Message */}
        {error && (
          <div className={styles.error}>
            ⚠️ {error}
          </div>
        )}

        {/* Results */}
        {imageUrls.length > 0 && (
          <div className={styles.resultsSection}>
            <h2>✨ Результаты</h2>
            <div className={styles.resultsGrid}>
              {imageUrls.map((url, i) => (
                <div key={i} className={styles.resultCard}>
                  <img src={url} alt={`result-${i}`} />
                  <button
                    onClick={() => copyToClipboard(url)}
                    className={styles.copyBtn}
                    title="Скопировать URL"
                  >
                    📋
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* History Toggle */}
        <button
          onClick={() => setShowHistory(!showHistory)}
          className={styles.historyToggle}
        >
          📜 История ({history.length})
        </button>

        {/* History Section */}
        {showHistory && (
          <div className={styles.historySection}>
            <div className={styles.historyHeader}>
              <h2>История генераций</h2>
              {history.length > 0 && (
                <button
                  onClick={handleClearHistory}
                  className={styles.clearBtn}
                >
                  🗑️ Очистить
                </button>
              )}
            </div>

            {history.length === 0 ? (
              <p className={styles.emptyHistory}>
                История пуста
              </p>
            ) : (
              <div className={styles.historyList}>
                {history.map(item => (
                  <div key={item.id} className={styles.historyItem}>
                    <div className={styles.historyMeta}>
                      <span className={styles.historyMode}>
                        {item.mode === 'txt2img' ? '📝' : '🖼️'}
                      </span>
                      <span className={styles.historyModel}>
                        {MODELS.find(m => m.id === item.model)?.label || item.model}
                      </span>
                      <span className={styles.historyTime}>
                        {new Date(item.createdAt).toLocaleTimeString('ru-RU')}
                      </span>
                    </div>
                    <p className={styles.historyPrompt}>
                      {item.prompt}
                    </p>
                    <div className={styles.historyThumbs}>
                      {item.urls.map((u, idx) => (
                        <div
                          key={idx}
                          className={styles.historyThumb}
                          onClick={() => copyToClipboard(u)}
                          title="Нажми, чтобы скопировать URL"
                        >
                          <img src={u} alt={`thumb-${idx}`} />
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        <footer className={styles.footer}>
          <p>Powered by Kie.ai & Telegram Mini Apps</p>
        </footer>
      </div>
    </main>
  );
}
