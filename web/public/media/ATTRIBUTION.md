# Curated Product Media Attribution

These images are the repository-owned local assets behind the storefront media reference. `web/src/catalog/mediaCatalog.ts` maps each curated `mediaKey` to one file; Products receive media only by explicit assignment, never automatically.

Each file is a locally stored copy of the source below, resized to 800 pixels wide and re-encoded as a progressive JPEG at quality 82. No other changes were made to the JPEG. For faster loading each JPEG also has two WebP copies (400 and 800 pixels wide, quality 80) with the same content and the same license; the storefront serves them through `<picture>` and keeps the JPEG as the fallback.

| Media key                 | File                          | Source page                                                                                                                                                                    | Author     | License                                                       |
| ------------------------- | ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------- | ------------------------------------------------------------- |
| `canvas-market-tote`      | `canvas-market-tote.jpg`      | [Canvas two-tone tote Navy and Natural7 (9038437258).jpg](<https://commons.wikimedia.org/wiki/File:Canvas_two-tone_tote_Navy_and_Natural7_(9038437258).jpg>)                   | Tom Beatty | [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/)     |
| `stoneware-pour-over-set` | `stoneware-pour-over-set.jpg` | [Manual drip (pour-over) coffee.jpg](<https://commons.wikimedia.org/wiki/File:Manual_drip_(pour-over)_coffee.jpg>)                                                             | Kim Sanso  | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| `workshop-workbench`      | `workshop-workbench.jpg`      | [Joinery workbench 1 - 19c - Technical museum, Nizhny Novgorod.jpg](https://commons.wikimedia.org/wiki/File:Joinery_workbench_1_-_19c_-_Technical_museum,_Nizhny_Novgorod.jpg) | Лапоть     | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |

Notes:

- The repository's Apache License 2.0 does not apply to these image files. Each remains under the license listed above.
- CC BY 2.0 requires attribution, which this file provides. The CC0 files require no attribution and are credited for traceability.
- The images are generic depictions of a product category for a fictional storefront. They do not represent a real product for sale.
- Temporary mockup or review images must not be copied into this directory. New media requires a rights review, optimization, and an entry in this table.
- Uploaded Product media added through the Admin surface is runtime data, not a curated asset. Uploaded images must not be copied into this directory or listed in this table.
