/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useRef, useState } from 'react';

interface AudioVisualizerProps {
  analyser: AnalyserNode | null;
  isPlaying: boolean;
  fromColor?: string;
  toColor?: string;
}

export default function AudioVisualizer({
  analyser,
  isPlaying,
  fromColor = '#7c3aed',
  toColor = '#db2777'
}: AudioVisualizerProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [dimensions, setDimensions] = useState({ width: 300, height: 60 });

  // Use ResizeObserver to safely adjust canvas coordinate dimensions
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const resizeObserver = new ResizeObserver((entries) => {
      if (!entries || entries.length === 0) return;
      const { width, height } = entries[0].contentRect;
      
      // Debounce slightly or just trigger state update
      setDimensions({
        width: Math.max(width, 100),
        height: Math.max(height, 20)
      });
    });

    resizeObserver.observe(container);
    return () => {
      resizeObserver.disconnect();
    };
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animationId: number;
    // We want a sutil number of bars (e.g. 40-50 bars)
    const fftSize = analyser ? analyser.fftSize : 128;
    const bufferLength = analyser ? analyser.frequencyBinCount : 64;
    
    // We only display the first 60% of frequencies because high-end frequencies are often empty
    const displayCount = Math.floor(bufferLength * 0.7);
    const dataArray = new Uint8Array(bufferLength);

    const draw = () => {
      animationId = requestAnimationFrame(draw);

      const width = canvas.width;
      const height = canvas.height;
      ctx.clearRect(0, 0, width, height);

      if (analyser && isPlaying) {
        analyser.getByteFrequencyData(dataArray);
      } else {
        // Slow decay on stop
        for (let i = 0; i < bufferLength; i++) {
          dataArray[i] = Math.max(0, dataArray[i] - 1.5);
        }
      }

      // Drawing styling
      const barSpacing = 3;
      const barWidth = (width / displayCount) - barSpacing;
      let x = 0;

      // Vertical center or bottom-aligned
      // Let's create a linear gradient
      const gradient = ctx.createLinearGradient(0, height, width, 0);
      gradient.addColorStop(0, fromColor);
      gradient.addColorStop(1, toColor);

      ctx.fillStyle = gradient;

      for (let i = 0; i < displayCount; i++) {
        const val = dataArray[i];
        // Scale bar height, maximum is 90% of canvas height
        const barHeight = (val / 255) * height * 0.9;
        
        // Render rounded bars
        if (barHeight > 0) {
          // Subtle glow
          ctx.shadowBlur = 4;
          ctx.shadowColor = fromColor;
          
          // Draw a soft rounded rect
          ctx.beginPath();
          const radius = Math.min(barWidth / 2, 3);
          
          // Bottom aligned bars
          ctx.roundRect(
            x, 
            height - barHeight, 
            Math.max(barWidth, 1.5), 
            barHeight, 
            [radius, radius, 0, 0]
          );
          ctx.fill();
        }

        x += barWidth + barSpacing;
        if (x > width) break;
      }
    };

    draw();

    return () => {
      cancelAnimationFrame(animationId);
    };
  }, [analyser, isPlaying, dimensions, fromColor, toColor]);

  return (
    <div ref={containerRef} className="w-full h-full relative overflow-hidden" id="visualizer-container">
      <canvas
        ref={canvasRef}
        width={dimensions.width}
        height={dimensions.height}
        className="block w-full h-full opacity-70"
        id="visualizer-canvas"
      />
    </div>
  );
}
