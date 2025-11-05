import React from 'react';
import { FiTrash2 } from 'react-icons/fi';

const ImagePreview = ({ image, alt = "Preview", className = "", onRemove }) => {
  if (!image) return null;

  // support either a single image string or an array of image urls
  const imgs = Array.isArray(image) ? image.filter(Boolean) : [image];

  return (
    <div className={`mt-2 ${className} flex flex-wrap gap-2`}>
      {imgs.map((src, idx) => (
        <div key={idx} className="relative">
          <img
            src={src}
            alt={`${alt} ${idx + 1}`}
            className="w-24 h-24 object-cover rounded-lg border border-gray-300 dark:border-gray-600 shadow-sm"
          />
          {onRemove && (
            <button
              type="button"
              aria-label={`Remove image ${idx + 1}`}
              onClick={() => onRemove(idx)}
              className="absolute -top-2 -right-2 bg-white dark:bg-slate-800 text-red-600 dark:text-red-400 rounded-full p-1 shadow hover:scale-105 transition-transform"
            >
              <FiTrash2 size={14} />
            </button>
          )}
        </div>
      ))}
    </div>
  );
};

export default ImagePreview;
