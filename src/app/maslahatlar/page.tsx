import { ArticlesIndex, articlesIndexMetadata } from "@/features/seo-pages/articles-pages";

export const generateMetadata = () => articlesIndexMetadata();

export default function Page() {
  return <ArticlesIndex />;
}
