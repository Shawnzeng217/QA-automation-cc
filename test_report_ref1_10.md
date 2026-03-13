# QA Test Report — Ref 1-10 (v8 Final)

| Ref | Requirement | Result |
|-----|-------------|--------|
| 1 | Track every time user opens the Home Page | ✅ PASS |
| 2 | Track clicks of top tags | ✅ PASS |
| 3 | Track clicks of Home Page Banner | ✅ PASS |
| 4 | Track click on Home Page "Search Hotel" Button | ✅ PASS |
| 5 | Track click on show more member benefit "Detailed Benefit" | ✅ PASS |
| 6 | Track click on member enroll on homepage | ✅ PASS |
| 7 | Track click on the campaign gallery on homepage | ✅ PASS |
| 8 | Track click on explore selection of top destination in top d | ✅ PASS |
| 9 | Track click on specific item in the Top Destination home pag | ✅ PASS |
| 10 | Track click on explore more in the Top Destination home page | ✅ PASS |

## Ref 1: Track every time user opens the Home Page
- **Result:** ✅ PASS
- **Method:** page.evaluate (post-load)
**Actual clickID:** `N/A`

## Ref 2: Track clicks of top tags
- **Result:** ✅ PASS
- **Method:** interceptor (console-stream)
**Actual clickID:** `Navigator > btn_top_destinations`

## Ref 3: Track clicks of Home Page Banner
- **Result:** ✅ PASS
- **Method:** interceptor (console-stream)
**Actual clickID:** `btn_Banner`

## Ref 4: Track click on Home Page "Search Hotel" Button
- **Result:** ✅ PASS
- **Method:** interceptor (console-stream)
**Actual clickID:** `Home > btn_Search hotel`

## Ref 5: Track click on show more member benefit "Detailed Benefit"
- **Result:** ✅ PASS
- **Method:** interceptor (console-stream)
**Actual clickID:** `Home > btn_Honors benefit`

## Ref 6: Track click on member enroll on homepage
- **Result:** ✅ PASS
- **Method:** interceptor (console-stream)
**Actual clickID:** `Home > btn_Enroll`

## Ref 7: Track click on the campaign gallery on homepage
- **Result:** ✅ PASS
- **Method:** interceptor (console-stream)
**Actual clickID:** `Home > btn_Campaign gallery`

## Ref 8: Track click on explore selection of top destination in top destination home page gallery
- **Result:** ✅ PASS
- **Method:** interceptor (console-stream)
**Actual clickID:** `Home > btn_Top destination : Location`

## Ref 9: Track click on specific item in the Top Destination home page gallery?
- **Result:** ✅ PASS
- **Method:** interceptor (console-stream)
**Actual clickID:** `Home > btn_Top destination : Card`

## Ref 10: Track click on explore more in the Top Destination home page gallery?
- **Result:** ✅ PASS
- **Method:** interceptor (console-stream)
**Actual clickID:** `Home > btn_Top destination : More`
