import { createFileRoute, Link } from "@tanstack/react-router";
import { Helmet } from "react-helmet-async";
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  ChevronRight,
  Clock,
  Facebook,
  Linkedin,
  Twitter,
  Share2,
  MessageCircle,
  BookOpen,
  User,
  Tag,
  Heart,
  Bookmark,
  Loader2,
  Package,
  Stethoscope,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Section } from "@/components/site/Section";
import { useState, useEffect, useMemo } from "react";
import { toast } from "sonner";
import ReactMarkdown from "react-markdown";
import { BlogComments } from "@/components/site/BlogComments";
import { useBlogBySlug, useBlogs } from "@/hooks/useBlogs";
import { useProducts } from "@/hooks/useProducts";
import { assetUrl, formatINR } from "@/services/api";
import { whatsappLink } from "@/components/site/FloatingActions";
import heroBg from "@/assets/hero-clinic-bg.jpg";

const formatBlogDate = (dateStr?: string) => {
  if (!dateStr) return "";
  try {
    return new Date(dateStr).toLocaleDateString("en-IN", { month: "short", day: "numeric", year: "numeric" });
  } catch {
    return dateStr;
  }
};

function sanitizeBlogHtml(html: string): string {
  if (!html) return "";
  return html
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, "")
    .replace(/on\w+="[^"]*"/gi, "")
    .replace(/on\w+='[^']*'/gi, "")
    .replace(/javascript:/gi, "")
    .replace(/vbscript:/gi, "")
    .replace(/data:text\/html/gi, "");
}

function toEmbedUrl(url?: string): string | undefined {
  if (!url) return undefined;
  const trimmed = url.trim();
  const ytWatch = trimmed.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/)([A-Za-z0-9_-]{6,})/);
  if (ytWatch?.[1]) {
    return `https://www.youtube.com/embed/${ytWatch[1]}`;
  }
  return trimmed;
}

export const Route = createFileRoute("/blog_/$slug")({
  component: BlogDetailPage,
});

export default function BlogDetailPage() {
  const { slug } = Route.useParams();
  const { data: blogResponse, isLoading } = useBlogBySlug(slug);
  const { data: allBlogsResponse } = useBlogs({ limit: 12 });
  const { data: remediesResponse } = useProducts({ limit: 4 });
  const remedies = remediesResponse?.data || [];

  const blog = useMemo(() => {
    if (blogResponse?.data) {
      const b = blogResponse.data;
      return {
        slug: b.slug,
        title: b.title,
        excerpt: b.excerpt,
        content: b.content || "",
        category: typeof b.category === "object" && b.category ? b.category.name : (b.category as string) || "Health",
        author: b.author || "Homeopathy Team",
        authorBio: b.author_bio || "Experienced homeopathic physician dedicated to holistic, root-cause healing.",
        publishDate: b.published_at || b.createdAt || new Date().toISOString(),
        featuredImage: b.featured_image ? assetUrl(b.featured_image) : "",
        featuredImageAlt: b.featured_image_alt || b.title,
        tags: (b.tags || []).filter(Boolean),
        views: b.views || 0,
        readingTime: b.reading_time,
        videoUrl: toEmbedUrl((b as any).video_url || (b as any).videoUrl),
      };
    }
    return null;
  }, [blogResponse]);

  const [isBookmarked, setIsBookmarked] = useState(false);
  const [isLiked, setIsLiked] = useState(false);
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  useEffect(() => {
    setHeroImgFailed(false);
  }, [slug, blog?.featuredImage]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const savedBookmarks = JSON.parse(localStorage.getItem("bookmarkedPosts") || "[]");
    const savedLikes = JSON.parse(localStorage.getItem("likedPosts") || "[]");
    setIsBookmarked(savedBookmarks.includes(slug));
    setIsLiked(savedLikes.includes(slug));
  }, [slug]);

  const handleBookmark = () => {
    const savedBookmarks = JSON.parse(localStorage.getItem("bookmarkedPosts") || "[]");
    const newBookmarks = isBookmarked
      ? savedBookmarks.filter((s: string) => s !== slug)
      : [...savedBookmarks, slug];
    localStorage.setItem("bookmarkedPosts", JSON.stringify(newBookmarks));
    setIsBookmarked(!isBookmarked);
    toast.success(!isBookmarked ? "Article saved to bookmarks" : "Removed from bookmarks");
  };

  const handleLike = () => {
    const savedLikes = JSON.parse(localStorage.getItem("likedPosts") || "[]");
    const newLikes = isLiked ? savedLikes.filter((s: string) => s !== slug) : [...savedLikes, slug];
    localStorage.setItem("likedPosts", JSON.stringify(newLikes));
    setIsLiked(!isLiked);
  };

  const handleNativeShare = async () => {
    if (typeof window === "undefined") return;
    const url = window.location.href;
    if (navigator.share && blog) {
      try {
        await navigator.share({ title: blog.title, text: blog.excerpt, url });
        return;
      } catch {
        // Fallback to clipboard
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      toast.success("Article link copied to clipboard");
    } catch {
      toast.info("Share this page URL from your browser address bar");
    }
  };

  const allOtherBlogs = useMemo(() => {
    return (allBlogsResponse?.data || [])
      .filter((b) => b.slug !== slug)
      .map((b) => ({
        slug: b.slug,
        title: b.title,
        excerpt: b.excerpt,
        category: typeof b.category === "object" && b.category ? b.category.name : (b.category as string) || "Health",
        featuredImage: b.featured_image ? assetUrl(b.featured_image) : "",
        publishDate: b.published_at || b.createdAt || new Date().toISOString(),
      }));
  }, [allBlogsResponse, slug]);

  const related = useMemo(() => {
    if (!blog) return [];
    const matching = allOtherBlogs.filter((b) => b.category === blog.category);
    if (matching.length >= 3) return matching.slice(0, 3);
    const others = allOtherBlogs.filter((b) => b.category !== blog.category);
    return [...matching, ...others].slice(0, 3);
  }, [allOtherBlogs, blog]);

  const { prev, next } = useMemo(() => {
    const list = allBlogsResponse?.data || [];
    const idx = list.findIndex((b) => b.slug === slug);
    if (idx === -1) return { prev: null, next: null };
    const prevItem = idx > 0 ? list[idx - 1] : null;
    const nextItem = idx < list.length - 1 ? list[idx + 1] : null;
    return {
      prev: prevItem ? { slug: prevItem.slug, title: prevItem.title, publishDate: prevItem.published_at || prevItem.createdAt } : null,
      next: nextItem ? { slug: nextItem.slug, title: nextItem.title, publishDate: nextItem.published_at || nextItem.createdAt } : null,
    };
  }, [allBlogsResponse, slug]);

  if (isLoading && !blog) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center bg-background px-4 py-24 text-center">
        <div className="flex items-center gap-2 text-muted-foreground">
          <Loader2 className="h-5 w-5 animate-spin text-primary" /> Loading article...
        </div>
      </div>
    );
  }

  if (!blog) {
    return (
      <div className="min-h-[60vh] bg-background px-4 py-24 text-center">
        <div className="mx-auto max-w-md rounded-3xl border border-border bg-card p-8 shadow-card">
          <BookOpen className="mx-auto h-12 w-12 text-primary/70 mb-4" />
          <h1 className="font-display text-3xl font-bold text-foreground">
            Blog Post Not Found
          </h1>
          <p className="mt-3 text-sm text-muted-foreground">
            The article you are looking for does not exist or has been moved.
          </p>
          <Button asChild variant="hero" className="mt-6 rounded-full px-8">
            <Link to="/blog">Back to Blog</Link>
          </Button>
        </div>
      </div>
    );
  }

  const shareUrl = typeof window !== "undefined" ? window.location.href : `/blog/${blog.slug}`;
  const shareText = encodeURIComponent(blog.title);
  const encodedUrl = encodeURIComponent(shareUrl);

  const shareLinks = [
    {
      icon: Facebook,
      label: "Facebook",
      href: `https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}`,
      color: "hover:bg-[#1877f2] hover:text-white",
    },
    {
      icon: Twitter,
      label: "Twitter",
      href: `https://twitter.com/intent/tweet?url=${encodedUrl}&text=${shareText}`,
      color: "hover:bg-[#000000] hover:text-white",
    },
    {
      icon: Linkedin,
      label: "LinkedIn",
      href: `https://www.linkedin.com/sharing/share-offsite/?url=${encodedUrl}`,
      color: "hover:bg-[#0a66c2] hover:text-white",
    },
    {
      icon: MessageCircle,
      label: "WhatsApp",
      href: `https://wa.me/?text=${shareText}%20${encodedUrl}`,
      color: "hover:bg-[#25d366] hover:text-white",
    },
  ];

  const plainWordCount = blog.content.replace(/<[^>]+>/g, " ").trim().split(/\s+/).filter(Boolean).length;
  const readingTime = blog.readingTime || Math.max(1, Math.ceil(plainWordCount / 200));
  const hasHtmlContent = /<[a-z][\s\S]*>/i.test(blog.content);

  return (
    <>
      <Helmet>
        <title>{blog.title} | MD's Homoeopathy</title>
        <meta name="description" content={blog.excerpt} />
        <meta property="og:title" content={blog.title} />
        <meta property="og:description" content={blog.excerpt} />
        {blog.featuredImage && <meta property="og:image" content={blog.featuredImage} />}
        <meta property="og:type" content="article" />
        <meta name="twitter:card" content="summary_large_image" />
      </Helmet>

      <article className="bg-background">
        {/* Hero Header */}
        <header className="relative overflow-hidden border-b border-border/60">
          <div
            className="absolute inset-0 bg-cover bg-bottom bg-no-repeat"
            style={{ backgroundImage: `url(${heroBg})` }}
          />
          <div className="absolute inset-0 bg-gradient-to-b from-background/92 via-background/85 to-background" />

          <div className="relative mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 pt-8 pb-10 md:pt-12 md:pb-12">
            {/* Breadcrumb */}
            <nav aria-label="Breadcrumb" className="mb-5">
              <ol className="flex flex-wrap items-center gap-1.5 text-xs sm:text-sm text-muted-foreground">
                <li>
                  <Link to="/" className="transition hover:text-primary">Home</Link>
                </li>
                <ChevronRight className="h-3.5 w-3.5" aria-hidden />
                <li>
                  <Link to="/blog" className="transition hover:text-primary">Blog</Link>
                </li>
                <ChevronRight className="h-3.5 w-3.5" aria-hidden />
                <li className="font-medium text-foreground line-clamp-1 max-w-xs sm:max-w-md" aria-current="page">
                  {blog.title}
                </li>
              </ol>
            </nav>

            <div className="flex flex-wrap items-center gap-2.5">
              <Badge className="rounded-full bg-leaf-soft text-primary hover:bg-leaf-soft px-3.5 py-1 text-xs font-semibold border border-primary/15">
                {blog.category}
              </Badge>
              <Badge variant="outline" className="rounded-full px-3.5 py-1 text-xs bg-card/80">
                <Clock className="mr-1.5 h-3.5 w-3.5 text-primary" />
                {readingTime} min read
              </Badge>
              <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground px-2">
                <Calendar className="h-3.5 w-3.5 text-primary" />
                {formatBlogDate(blog.publishDate)}
              </span>
            </div>

            <h1 className="mt-4 font-display text-3xl sm:text-4xl md:text-5xl font-bold leading-[1.15] text-foreground text-balance">
              {blog.title}
            </h1>

            <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-border/60 pt-5">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-full bg-primary text-primary-foreground font-bold text-base shadow-soft">
                  {blog.author.charAt(0).toUpperCase()}
                </div>
                <div>
                  <span className="block text-sm font-semibold text-foreground">{blog.author}</span>
                  <span className="text-xs text-muted-foreground">MD&apos;s Homoeopathy Medical Team</span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleLike}
                  className={`gap-1.5 rounded-full bg-card ${
                    isLiked ? "border-red-500 bg-red-50 text-red-600 hover:bg-red-100" : ""
                  }`}
                >
                  <Heart className={`h-4 w-4 ${isLiked ? "fill-red-500 text-red-500" : ""}`} />
                  {isLiked ? "Liked" : "Like"}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleBookmark}
                  className={`gap-1.5 rounded-full bg-card ${
                    isBookmarked ? "border-primary bg-leaf-soft text-primary" : ""
                  }`}
                >
                  <Bookmark className={`h-4 w-4 ${isBookmarked ? "fill-primary" : ""}`} />
                  {isBookmarked ? "Saved" : "Save"}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleNativeShare}
                  className="gap-1.5 rounded-full bg-card"
                >
                  <Share2 className="h-4 w-4" />
                  Share
                </Button>
              </div>
            </div>
          </div>
        </header>

        {/* Featured Image */}
        {blog.featuredImage && !heroImgFailed && (
          <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 pt-8">
            <div className="overflow-hidden rounded-3xl border border-border bg-leaf-soft shadow-card">
              <img
                src={blog.featuredImage}
                alt={blog.featuredImageAlt}
                onError={() => setHeroImgFailed(true)}
                className="w-full max-h-[480px] aspect-[16/9] object-cover"
              />
            </div>
          </div>
        )}

        {/* Main Editorial Content + Sidebar */}
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-10 md:py-12">
          <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_320px] items-start">
            {/* Left Main Article Column */}
            <div className="min-w-0 space-y-8">
              <div className="rounded-3xl border border-border bg-card p-6 sm:p-8 md:p-10 shadow-card">
                {/* Summary / Key Takeaway */}
                {blog.excerpt && (
                  <div className="mb-8 rounded-2xl border-l-4 border-primary bg-leaf-soft/70 p-5 sm:p-6">
                    <div className="flex items-start gap-3">
                      <BookOpen className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
                      <div>
                        <span className="text-xs font-bold uppercase tracking-wider text-primary">
                          Article Summary
                        </span>
                        <p className="mt-1.5 text-base sm:text-lg leading-relaxed text-foreground/90 font-medium">
                          {blog.excerpt}
                        </p>
                      </div>
                    </div>
                  </div>
                )}

                {/* Optional embedded video */}
                {blog.videoUrl && (
                  <div className="mb-8 overflow-hidden rounded-2xl border border-border shadow-soft">
                    <div className="aspect-video">
                      <iframe
                        src={blog.videoUrl}
                        title={`${blog.title} video`}
                        className="h-full w-full"
                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                        allowFullScreen
                      />
                    </div>
                  </div>
                )}

                {/* Formatted Article Body (supports both HTML and Markdown/Plain Text) */}
                {hasHtmlContent ? (
                  <div
                    className="blog-prose"
                    dangerouslySetInnerHTML={{ __html: sanitizeBlogHtml(blog.content) }}
                  />
                ) : (
                  <div className="blog-prose">
                    <ReactMarkdown>{blog.content}</ReactMarkdown>
                  </div>
                )}

                {/* Tags */}
                {blog.tags.length > 0 && (
                  <div className="mt-10 pt-6 border-t border-border flex flex-wrap items-center gap-2">
                    <span className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground mr-1">
                      <Tag className="h-3.5 w-3.5" /> Tags:
                    </span>
                    {blog.tags.map((tag) => (
                      <Badge key={tag} variant="outline" className="rounded-full px-3 py-1 text-xs">
                        #{tag}
                      </Badge>
                    ))}
                  </div>
                )}
              </div>

              {/* Share Section */}
              <div className="rounded-3xl border border-border bg-card p-6 shadow-soft">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-center gap-2.5">
                    <span className="grid h-9 w-9 place-items-center rounded-full bg-leaf-soft text-primary">
                      <Share2 className="h-4 w-4" />
                    </span>
                    <div>
                      <div className="font-semibold text-sm text-foreground">Found this helpful?</div>
                      <div className="text-xs text-muted-foreground">Share this health guide with family &amp; friends</div>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {shareLinks.map(({ icon: Icon, label, href, color }) => (
                      <a
                        key={label}
                        href={href}
                        target="_blank"
                        rel="noreferrer"
                        aria-label={`Share on ${label}`}
                        className={`grid h-10 w-10 place-items-center rounded-full border border-border bg-background text-muted-foreground transition-all hover:scale-105 ${color}`}
                      >
                        <Icon className="h-4 w-4" />
                      </a>
                    ))}
                  </div>
                </div>
              </div>

              {/* Author Bio */}
              <div className="rounded-3xl border border-border bg-card p-6 shadow-soft">
                <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center">
                  <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-leaf-soft text-xl font-bold text-primary">
                    {blog.author.charAt(0).toUpperCase()}
                  </div>
                  <div className="flex-1">
                    <div className="text-xs font-semibold uppercase tracking-wide text-primary">Written By</div>
                    <h3 className="font-display text-lg font-bold text-foreground">{blog.author}</h3>
                    <p className="mt-1 text-sm text-muted-foreground leading-relaxed">{blog.authorBio}</p>
                  </div>
                  <Button asChild variant="outline" size="sm" className="rounded-full shrink-0">
                    <Link to="/appointment">Consult Doctor</Link>
                  </Button>
                </div>
              </div>

              {/* Previous / Next navigation */}
              {(prev || next) && (
                <div className="grid gap-4 sm:grid-cols-2">
                  {prev ? (
                    <Link
                      to="/blog/$slug"
                      params={{ slug: prev.slug }}
                      className="group flex flex-col rounded-2xl border border-border bg-card p-5 shadow-soft transition-all hover:shadow-card hover:-translate-y-0.5"
                    >
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-primary">
                        <ArrowLeft className="h-3.5 w-3.5" /> Previous Article
                      </span>
                      <span className="mt-2 font-semibold leading-snug group-hover:text-primary line-clamp-2">
                        {prev.title}
                      </span>
                      <span className="mt-1 text-xs text-muted-foreground">
                        {formatBlogDate(prev.publishDate)}
                      </span>
                    </Link>
                  ) : (
                    <span className="hidden sm:block" />
                  )}
                  {next && (
                    <Link
                      to="/blog/$slug"
                      params={{ slug: next.slug }}
                      className="group flex flex-col items-end rounded-2xl border border-border bg-card p-5 text-right shadow-soft transition-all hover:shadow-card hover:-translate-y-0.5"
                    >
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-primary">
                        Next Article <ArrowRight className="h-3.5 w-3.5" />
                      </span>
                      <span className="mt-2 font-semibold leading-snug group-hover:text-primary line-clamp-2">
                        {next.title}
                      </span>
                      <span className="mt-1 text-xs text-muted-foreground">
                        {formatBlogDate(next.publishDate)}
                      </span>
                    </Link>
                  )}
                </div>
              )}

              {/* Comments */}
              <BlogComments blogSlug={blog.slug} />
            </div>

            {/* Right Sticky Sidebar */}
            <aside className="space-y-6 lg:sticky lg:top-24">
              {/* Consultation Card */}
              <div className="rounded-3xl border border-primary/20 bg-gradient-to-br from-leaf-soft/90 to-card p-6 shadow-soft space-y-4">
                <div className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-primary text-primary-foreground">
                  <Stethoscope className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="font-display text-xl font-bold text-foreground">
                    Need Personalized Advice?
                  </h3>
                  <p className="mt-1.5 text-sm text-muted-foreground leading-relaxed">
                    Speak directly with our homeopathic doctors for root-cause treatment tailored to your symptoms.
                  </p>
                </div>
                <div className="space-y-2.5">
                  <Button asChild variant="hero" className="w-full rounded-full">
                    <Link to="/appointment">Book Consultation</Link>
                  </Button>
                  <Button asChild variant="outline" className="w-full rounded-full bg-card">
                    <a
                      href={whatsappLink(`Hi, I read "${blog.title}" and have a health question.`)}
                      target="_blank"
                      rel="noreferrer"
                    >
                      <MessageCircle className="h-4 w-4 text-whatsapp" /> Chat on WhatsApp
                    </a>
                  </Button>
                </div>
              </div>

              {/* Recommended Remedies */}
              {remedies.length > 0 && (
                <div className="rounded-3xl border border-border bg-card p-6 shadow-soft space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="font-display text-lg font-bold text-foreground">Recommended Kits</h3>
                    <Link to="/shop" className="text-xs font-semibold text-primary hover:underline">
                      View Shop
                    </Link>
                  </div>
                  <div className="space-y-3">
                    {remedies.slice(0, 3).map((item) => {
                      const img = item.image ? assetUrl(item.image) : "";
                      return (
                        <Link
                          key={item._id || item.slug}
                          to="/shop/$slug"
                          params={{ slug: item.slug }}
                          className="group flex items-center gap-3 rounded-2xl border border-border/70 p-2.5 transition hover:border-primary/40 hover:bg-leaf-soft/40"
                        >
                          <div className="h-14 w-14 shrink-0 overflow-hidden rounded-xl bg-leaf-soft grid place-items-center">
                            {img ? (
                              <img src={img} alt={item.name} className="h-full w-full object-cover" />
                            ) : (
                              <Package className="h-5 w-5 text-primary/60" />
                            )}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="text-sm font-semibold text-foreground group-hover:text-primary line-clamp-1">
                              {item.name}
                            </div>
                            <div className="text-xs font-bold text-primary mt-0.5">{formatINR(item.price)}</div>
                          </div>
                        </Link>
                      );
                    })}
                  </div>
                </div>
              )}

              <Link
                to="/blog"
                className="inline-flex items-center gap-2 text-sm font-semibold text-primary hover:underline px-2"
              >
                <ArrowLeft className="h-4 w-4" /> Back to all articles
              </Link>
            </aside>
          </div>
        </div>

        {/* Related Articles */}
        {related.length > 0 && (
          <Section className="bg-gradient-to-b from-leaf-soft/30 to-background py-14 md:py-16">
            <div className="flex items-center justify-between gap-4">
              <h2 className="font-display text-2xl md:text-3xl font-bold">Related Articles</h2>
              <Link
                to="/blog"
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline"
              >
                View all <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
            <div className="mt-8 grid gap-6 md:grid-cols-3">
              {related.map((post) => (
                <Link
                  key={post.slug}
                  to="/blog/$slug"
                  params={{ slug: post.slug }}
                  className="group flex flex-col overflow-hidden rounded-3xl border border-border bg-card shadow-soft transition-all hover:-translate-y-1 hover:shadow-card"
                >
                  <div className="aspect-[16/10] overflow-hidden bg-leaf-soft flex items-center justify-center">
                    {post.featuredImage ? (
                      <img
                        src={post.featuredImage}
                        alt={post.title}
                        loading="lazy"
                        className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                      />
                    ) : (
                      <BookOpen className="h-10 w-10 text-primary/50" />
                    )}
                  </div>
                  <div className="flex flex-1 flex-col p-5">
                    <Badge variant="secondary" className="self-start text-xs bg-leaf-soft text-primary">
                      {post.category}
                    </Badge>
                    <h3 className="mt-2.5 font-display text-lg font-bold leading-snug group-hover:text-primary line-clamp-2">
                      {post.title}
                    </h3>
                    <p className="mt-1.5 flex-1 line-clamp-2 text-sm text-muted-foreground">
                      {post.excerpt}
                    </p>
                    <div className="mt-4 flex items-center justify-between pt-3 border-t border-border/60">
                      <span className="text-xs text-muted-foreground">{formatBlogDate(post.publishDate)}</span>
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-primary">
                        Read more <ArrowRight className="h-3.5 w-3.5" />
                      </span>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          </Section>
        )}

        {/* Bottom CTA */}
        <Section className="py-14 md:py-16">
          <div className="relative overflow-hidden rounded-[2.5rem] bg-gradient-to-br from-primary via-primary/95 to-secondary p-8 sm:p-12 md:p-16 text-center shadow-2xl">
            <div className="absolute -right-20 -top-20 h-64 w-64 rounded-full bg-white/10 blur-3xl" />
            <div className="absolute -bottom-20 -left-20 h-64 w-64 rounded-full bg-white/10 blur-3xl" />

            <div className="relative">
              <Badge className="mb-4 bg-white/20 text-white hover:bg-white/20 border-0">
                Get Started Today
              </Badge>
              <h2 className="font-display text-2xl md:text-4xl font-bold text-white">
                Ready to start your healing journey?
              </h2>
              <p className="mx-auto mt-3 max-w-xl text-white/90 text-sm sm:text-base">
                Book a consultation with our experienced homeopathic doctors and take the first step towards natural wellness.
              </p>
              <div className="mt-8 flex flex-wrap justify-center gap-4">
                <Button
                  asChild
                  size="lg"
                  className="rounded-full bg-white text-primary hover:bg-white/90 hover:scale-105 transition-transform"
                >
                  <Link to="/appointment">Book Appointment</Link>
                </Button>
                <Button
                  asChild
                  size="lg"
                  variant="outline"
                  className="rounded-full border-white/30 bg-white/10 text-white hover:bg-white/20"
                >
                  <Link to="/contact">Contact Us</Link>
                </Button>
              </div>
            </div>
          </div>
        </Section>
      </article>
    </>
  );
}
