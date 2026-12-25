# Files of a real database

A server from the official release archive of 26.12.1 wrote these files on 23 December 2026, on Linux with Java 21. They were copied while the server ran, after the last page had been written, and packed with gzip. The tests of the page reader compare what they hold with the statements below.

| File                                   | Statements                                                                                                                                    |
| -------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| `note.bucket`, `names.dict`, `log.wal` | A document type `Note` with one bucket. Three records, Milk, Bread and Eggs. Bread is deleted. Then one record with a text of 131,072 letters |
| `code.lsm`                             | A unique LSM index over the whole numbers 1 to 3,000                                                                                          |
| `serial.hash`                          | A unique hash index over the same numbers                                                                                                     |
| `word-open.lsm`, `word-merged.lsm`     | An LSM index over `apple` and 5,500 texts of about 520 letters, after its first merge                                                         |

`plans.json` holds the plans that it gave for 20 questions, with EXPLAIN and with PROFILE.
