import { cache } from "react";
import { fetchCmsSnapshot } from "./content-api";

export const getCmsSnapshot = cache(fetchCmsSnapshot);
