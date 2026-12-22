import { getSearchDocs } from "@/lib/search/server";
import { SearchBox } from "./SearchBox";

/**
 * Der Suchindex geht als Prop an den Browser. Er steckt im Layout, das der App Router
 * behält; übertragen wird er also nur bei vollen Seitenaufrufen.
 */
export async function SearchBar() {
  const docs = await getSearchDocs();
  return <SearchBox docs={docs} />;
}
