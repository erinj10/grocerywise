import React, { useEffect, useMemo, useState } from "react";
import { FiBookmark, FiShare2, FiClock } from "react-icons/fi";

/*
  Enhanced BlogItem component
  - Beautiful card UI with image, category chip, gradient overlay, and hover effects
  - Meta info: date, author, read time
  - Excerpt with safe truncation
  - Tags (up to 3)
  - Bookmark toggle persisted in localStorage
  - Share button (uses Web Share API if available, else copies link)
  - Image loading skeleton
  - Backwards compatible: works without props using sensible demo defaults
*/

const demoBlog = {
  id: "demo-1",
  title: "5 Fresh Produce Tips for a Greener Kitchen",
  image:
    "https://images.tokopedia.net/blog-tokopedia-com/uploads/2021/11/Edited-Tokopedia-Now-1.jpg",
  category: "Guides",
  author: "GroceryWise Editorial",
  date: "2024-10-12",
  readTime: "4 min",
  excerpt:
    "Learn how to store, prep, and enjoy fresh produce to reduce waste and keep your meals vibrant and nutritious.",
  tags: ["sustainability", "produce", "kitchen"],
  url: "#",
};

const STORAGE_KEY = "gw-saved-blogs";

const BlogItem = ({ blog = demoBlog, onReadMore }) => {
  const [imageLoaded, setImageLoaded] = useState(false);
  const [shareCopied, setShareCopied] = useState(false);
  const [isSaved, setIsSaved] = useState(false);

  const blogId = useMemo(() => blog?.id || blog?.slug || blog?.title || "demo", [blog]);

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
      setIsSaved(saved.includes(blogId));
    } catch (_) {
      // ignore
    }
  }, [blogId]);

  const displayDate = useMemo(() => {
    if (!blog?.date) return "";
    const d = new Date(blog.date);
    if (Number.isNaN(d.getTime())) return String(blog.date);
    return d.toLocaleDateString(undefined, {
      year: "numeric",
      month: "short",
      day: "2-digit",
    });
  }, [blog?.date]);

  const shortExcerpt = useMemo(() => {
    const text = blog?.excerpt || "";
    return text.length > 120 ? text.slice(0, 117) + "..." : text;
  }, [blog?.excerpt]);

  const toggleSaved = () => {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
      let next;
      if (saved.includes(blogId)) {
        next = saved.filter((id) => id !== blogId);
        setIsSaved(false);
      } else {
        next = [...saved, blogId];
        setIsSaved(true);
      }
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch (_) {
      // ignore storage errors
    }
  };

  const handleShare = async () => {
    const shareUrl = blog?.url || (typeof window !== "undefined" ? window.location.href : "#");
    try {
      if (navigator.share) {
        await navigator.share({
          title: blog?.title || "Blog Post",
          text: blog?.excerpt || "Check out this article",
          url: shareUrl,
        });
      } else if (navigator.clipboard) {
        await navigator.clipboard.writeText(shareUrl);
        setShareCopied(true);
        setTimeout(() => setShareCopied(false), 1500);
      }
    } catch (_) {
      // user cancelled or share failed
    }
  };

  const handleReadMore = () => {
    if (typeof onReadMore === "function") return onReadMore(blog);
    if (blog?.url) {
      window.open(blog.url, "_self");
    }
  };

  return (
    <article className="blogItem group relative bg-white rounded-xl border border-emerald-100 overflow-hidden shadow-sm hover:shadow-md transition duration-300">
      {/* Image wrapper */}
      <div className="imgWrapper relative aspect-[16/10] overflow-hidden bg-gray-100">
        {!imageLoaded && <div className="absolute inset-0 animate-pulse bg-gray-100" />}
        <img
          src={blog?.image || demoBlog.image}
          alt={blog?.title ? `${blog.title} cover` : "Blog image"}
          className="w-full h-full object-cover transform group-hover:scale-105 transition duration-700"
          onLoad={() => setImageLoaded(true)}
          loading="lazy"
        />
        {/* Gradient overlay */}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-black/40 to-transparent" />

        {/* Category chip */}
        {blog?.category && (
          <span className="absolute top-3 left-3 z-10 inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-600 text-white text-[11px] font-semibold shadow-sm">
            {blog.category}
          </span>
        )}

        {/* Action buttons */}
        <div className="absolute top-3 right-3 z-10 flex gap-2">
          <button
            type="button"
            aria-label={isSaved ? "Remove bookmark" : "Save bookmark"}
            onClick={toggleSaved}
            className="rounded-full p-2 bg-black/40 hover:bg-black/60 text-white backdrop-blur-sm transition"
          >
            <FiBookmark className={isSaved ? "text-emerald-300" : ""} />
          </button>
          <button
            type="button"
            aria-label="Share article"
            onClick={handleShare}
            className="rounded-full p-2 bg-black/40 hover:bg-black/60 text-white backdrop-blur-sm transition"
          >
            <FiShare2 />
          </button>
        </div>
      </div>

      {/* Content */}
      <div className="p-4">
        <h3 className="text-[18px] md:text-[20px] font-[700] text-gray-900 group-hover:text-emerald-700 transition-colors line-clamp-2">
          {blog?.title || demoBlog.title}
        </h3>

        <div className="mt-1 flex flex-wrap items-center gap-3 text-[12px] text-gray-500">
          {displayDate && <span>{displayDate}</span>}
          {blog?.readTime && (
            <span className="inline-flex items-center gap-1">
              <FiClock className="text-gray-400" /> {blog.readTime}
            </span>
          )}
          {blog?.author && <span className="truncate">by {blog.author}</span>}
        </div>

        {shortExcerpt && (
          <p className="mt-2 text-[13px] md:text-[14px] text-gray-600">
            {shortExcerpt}
          </p>
        )}

        <div className="mt-3 flex items-center justify-between">
          <div className="flex flex-wrap gap-1.5">
            {Array.isArray(blog?.tags) &&
              blog.tags.slice(0, 3).map((tag) => (
                <span
                  key={tag}
                  className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[11px] font-semibold"
                >
                  #{tag}
                </span>
              ))}
          </div>

          <button
            type="button"
            onClick={handleReadMore}
            className="text-emerald-700 hover:text-emerald-800 font-semibold text-[13px] md:text-[14px]"
          >
            Read more →
          </button>
        </div>

        {shareCopied && (
          <div className="mt-2 text-[12px] text-emerald-700">Link copied to clipboard</div>
        )}
      </div>
    </article>
  );
};

export default BlogItem;
