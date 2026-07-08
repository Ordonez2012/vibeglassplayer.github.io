/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useRef, useState } from 'react';
import { Upload, Music, Plus } from 'lucide-react';

interface FileLoaderProps {
  onFilesSelected: (files: FileList | File[]) => void;
  compact?: boolean;
}

export default function FileLoader({ onFilesSelected, compact = false }: FileLoaderProps) {
  const [isDragOver, setIsDragOver] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      onFilesSelected(e.dataTransfer.files);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      onFilesSelected(e.target.files);
    }
  };

  const triggerBrowse = () => {
    fileInputRef.current?.click();
  };

  // Accepted audio extensions/mimetypes
  const acceptTypes = ".mp3,.ogg,.wav,.flac,.m4a,audio/*";

  if (compact) {
    return (
      <div id="file-loader-compact" className="relative">
        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept={acceptTypes}
          onChange={handleFileChange}
          className="hidden"
          id="compact-file-input"
        />
        <button
          onClick={triggerBrowse}
          type="button"
          id="add-music-btn"
          className="flex items-center gap-2 px-3 py-1.5 text-xs font-medium text-[#a78bfa] hover:text-[#c084fc] bg-white/5 hover:bg-white/10 border border-white/10 hover:border-white/20 rounded-full transition-all duration-300 shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#a78bfa]/50"
        >
          <Plus className="w-3.5 h-3.5" />
          Añadir Pistas
        </button>
      </div>
    );
  }

  return (
    <div
      id="file-loader-fullscreen"
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      className={`glass-panel w-full max-w-lg p-10 flex flex-col items-center justify-center text-center border-dashed border-2 cursor-pointer transition-all duration-300 group ${
        isDragOver
          ? 'border-[#a78bfa] bg-white/10 scale-[1.02] shadow-[0_0_25px_rgba(167,139,250,0.2)]'
          : 'border-white/15 hover:border-white/35 hover:bg-white/8 hover:scale-[1.01]'
      }`}
      onClick={triggerBrowse}
    >
      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept={acceptTypes}
        onChange={handleFileChange}
        className="hidden"
        id="fullscreen-file-input"
      />

      <div className="w-16 h-16 rounded-full bg-[#a78bfa]/10 flex items-center justify-center mb-6 border border-[#a78bfa]/20 group-hover:scale-110 transition-transform duration-300" id="upload-icon-wrapper">
        <Upload className="w-8 h-8 text-[#a78bfa] animate-pulse" />
      </div>

      <h3 className="font-syne font-bold text-xl text-white mb-2" id="loader-title">
        Arrastra tu música aquí
      </h3>
      <p className="font-sans text-sm text-white/60 mb-6 max-w-xs" id="loader-desc">
        O haz clic para explorar tus archivos locales. Soporta archivos MP3, WAV, OGG, FLAC y M4A.
      </p>

      <button
        type="button"
        className="px-6 py-2.5 bg-gradient-to-r from-[#7c3aed] to-[#db2777] text-white font-medium rounded-full text-sm shadow-[0_4px_15px_rgba(124,58,237,0.3)] hover:shadow-[0_4px_25px_rgba(124,58,237,0.5)] hover:scale-105 active:scale-95 transition-all duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-purple-500"
        id="browse-files-btn"
      >
        Seleccionar Archivos
      </button>

      <div className="flex items-center gap-1.5 mt-6 text-xs text-white/35" id="loader-footer">
        <Music className="w-3.5 h-3.5" />
        <span className="font-sans uppercase tracking-wider text-[10px]">Reproductor 100% Offline</span>
      </div>
    </div>
  );
}
