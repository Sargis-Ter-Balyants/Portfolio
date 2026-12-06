import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { isHttpUrl } from "@/lib/content";
const media = /^\/api\/media\/[a-f0-9]{24}$/;
export function Markdown({
  source,
  preview = false,
}: {
  source: string;
  preview?: boolean;
}) {
  return (
    <div className="prose">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        skipHtml
        urlTransform={(url, key) =>
          key === "src"
            ? media.test(url)
              ? url + (preview ? "?preview=1" : "")
              : ""
            : isHttpUrl(url) || /^#[a-z0-9-]+$/i.test(url)
              ? url
              : ""
        }
        components={{
          a: ({ href, children }) =>
            href ? (
              <a href={href} rel="noopener noreferrer">
                {children}
              </a>
            ) : (
              <span>{children}</span>
            ),
          img: ({ src, alt }) =>
            typeof src === "string" && src && alt ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={src} alt={alt} loading="lazy" />
            ) : null,
        }}
      >
        {source}
      </ReactMarkdown>
    </div>
  );
}
