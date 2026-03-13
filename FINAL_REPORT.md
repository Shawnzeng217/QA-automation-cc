# Web QA 自动化验证报告

> [!NOTE]
> 本次验证重点关注 Ref 1-15 (首页相关)。比对逻辑：确保 Spec 要求的结构和字段完全存在且严格匹配。提供完整代码供人工肉眼观察冗余。

## Ref 1: Track every time user opens the Home Page
**验证状态:** ✅ 通过 (PASS)

### 🔍 代码对比 (Carousel)
````carousel
```json
// [Slide 1] Expected: Spec 验收标准要求的代码
{
  "global": {
    "page": {
      "language": "zh-CN",
      "brandCode": "HI",
      "primaryCategory": "Home",
      "pageType": "Home",
      "siteName": "HiltonChina",
      "version": "index"
    }
  }
}
```
<!-- slide -->
```json
// [Slide 2] Actual (Subset): 实际抓取到的对应部分 (保持原始顺序)
{
  "global": {
    "page": {
      "language": "zh-CN",
      "brandCode": "HI",
      "primaryCategory": "Home",
      "pageType": "Home",
      "siteName": "HiltonChina",
      "version": "index"
    }
  }
}
```
<!-- slide -->
```json
// [Slide 3] Full Actual: 浏览器返回的完整 digitalData (供肉眼观察冗余)
{
  "page": {
    "pageInfo": {
      "pageName": "",
      "pageType": "Home",
      "language": "zh-CN",
      "version": "index"
    },
    "attributes": {
      "brandCode": "HI",
      "siteName": "HiltonChina"
    }
  },
  "global": {
    "page": {
      "language": "zh-CN",
      "brandCode": "HI",
      "primaryCategory": "Home",
      "pageType": "Home",
      "siteName": "HiltonChina",
      "version": "index"
    }
  },
  "click": {
    "clickID": ""
  }
}
```
````

> [!TIP]
> 所有 Spec 要求的关键结构和字段均已匹配成功。请滑至 Slide 3 审阅冗余部分。

---

## Ref 2: Track clicks of top tags
**验证状态:** ❌ 未通过 (FAIL)

### 🔍 代码对比 (Carousel)
````carousel
```json
// [Slide 1] Expected: Spec 验收标准要求的代码
{
  "click": {
    "clickID": "Navigator > btn_{dynamic}"
  },
  "global": {
    "page": {
      "language": "zh-CN",
      "brandCode": "HI",
      "primaryCategory": "Home",
      "pageType": "Home",
      "siteName": "HiltonChina",
      "version": "index"
    }
  }
}
```
<!-- slide -->
```json
// [Slide 2] Actual (Subset): 实际抓取到的对应部分 (保持原始顺序)
{
  "click": {
    "clickID": "Navigator > btn_top_destinations"
  },
  "global": {
    "page": {
      "pageType": "Home",
      "primaryCategory": "Home",
      "siteName": "HiltonChina"
    }
  }
}
```
<!-- slide -->
```json
// [Slide 3] Full Actual: 浏览器返回的完整 digitalData (供肉眼观察冗余)
{
  "click": {
    "clickID": "Navigator > btn_top_destinations"
  },
  "global": {
    "page": {
      "pageType": "Home",
      "primaryCategory": "Home",
      "siteName": "HiltonChina"
    }
  }
}
```
````

### 💡 诊断详情
- **字段路径**: `global.page.language`
  - **问题**: Required field missing in actual data
- **字段路径**: `global.page.brandCode`
  - **问题**: Required field missing in actual data
- **字段路径**: `global.page.version`
  - **问题**: Required field missing in actual data

**🛠️ 可能原因 (致 Dev):**

- **字段丢失**: 交互后 digitalData 对象刷新，但 global.page 下的静态属性未被重新赋值。

---

## Ref 3: Track clicks of Home Page Banner
**验证状态:** ❌ 未通过 (FAIL)

### 🔍 代码对比 (Carousel)
````carousel
```json
// [Slide 1] Expected: Spec 验收标准要求的代码
{
  "click": {
    "clickID": "btn_Banner"
  },
  "global": {
    "page": {
      "language": "zh-CN",
      "brandCode": "HI",
      "primaryCategory": "Home",
      "pageType": "Home",
      "siteName": "HiltonChina",
      "version": "index"
    }
  }
}
```
<!-- slide -->
```json
// [Slide 2] Actual (Subset): 实际抓取到的对应部分 (保持原始顺序)
{
  "click": {
    "clickID": "Navigator > btn_Banner"
  },
  "global": {
    "page": {
      "siteName": "HiltonChina"
    }
  }
}
```
<!-- slide -->
```json
// [Slide 3] Full Actual: 浏览器返回的完整 digitalData (供肉眼观察冗余)
{
  "click": {
    "clickID": "Navigator > btn_Banner"
  },
  "global": {
    "page": {
      "siteName": "HiltonChina"
    }
  }
}
```
````

### 💡 诊断详情
- **字段路径**: `click.clickID`
  - **问题**: Value mismatch (Expected "btn_Banner", Got "Navigator > btn_Banner")
  - **对比**: 期望 `"btn_Banner"`，实际为 `"Navigator > btn_Banner"`。
- **字段路径**: `global.page.language`
  - **问题**: Required field missing in actual data
- **字段路径**: `global.page.brandCode`
  - **问题**: Required field missing in actual data
- **字段路径**: `global.page.primaryCategory`
  - **问题**: Required field missing in actual data
- **字段路径**: `global.page.pageType`
  - **问题**: Required field missing in actual data
- **字段路径**: `global.page.version`
  - **问题**: Required field missing in actual data

**🛠️ 可能原因 (致 Dev):**

- **值不匹配**: 可能是由于大小写差异（如 zh-CN vs zh-cn）或 ID 前缀不一致导致。
- **字段丢失**: 交互后 digitalData 对象刷新，但 global.page 下的静态属性未被重新赋值。

---

## Ref 4: Track click on Home Page "Search Hotel" Button
**验证状态:** ✅ 通过 (PASS)

### 🔍 代码对比 (Carousel)
````carousel
```json
// [Slide 1] Expected: Spec 验收标准要求的代码
{
  "click": {
    "clickID": "Home > btn_Search hotel"
  },
  "global": {
    "page": {
      "language": "zh-CN",
      "brandCode": "HI",
      "primaryCategory": "Home",
      "pageType": "Home",
      "siteName": "HiltonChina",
      "version": "index"
    }
  }
}
```
<!-- slide -->
```json
// [Slide 2] Actual (Subset): 实际抓取到的对应部分 (保持原始顺序)
{
  "click": {
    "clickID": "Home > btn_Search hotel"
  },
  "global": {
    "page": {
      "language": "zh-CN",
      "brandCode": "HI",
      "primaryCategory": "Home",
      "pageType": "Home",
      "siteName": "HiltonChina",
      "version": "index"
    }
  }
}
```
<!-- slide -->
```json
// [Slide 3] Full Actual: 浏览器返回的完整 digitalData (供肉眼观察冗余)
{
  "click": {
    "clickID": "Home > btn_Search hotel"
  },
  "global": {
    "page": {
      "language": "zh-CN",
      "brandCode": "HI",
      "primaryCategory": "Home",
      "pageType": "Home",
      "siteName": "HiltonChina",
      "version": "index"
    }
  }
}
```
````

> [!TIP]
> 所有 Spec 要求的关键结构和字段均已匹配成功。请滑至 Slide 3 审阅冗余部分。

---

## Ref 5: Track click on show more member benefit "Detailed Benefit"
**验证状态:** ❌ 未通过 (FAIL)

### 🔍 代码对比 (Carousel)
````carousel
```json
// [Slide 1] Expected: Spec 验收标准要求的代码
{
  "click": {
    "clickID": "Home > btn_Honors benefit"
  },
  "global": {
    "page": {
      "language": "zh-CN",
      "brandCode": "HI",
      "primaryCategory": "Home",
      "pageType": "Home",
      "siteName": "HiltonChina",
      "version": "index"
    }
  }
}
```
<!-- slide -->
```json
// [Slide 2] Actual (Subset): 实际抓取到的对应部分 (保持原始顺序)
{
  "click": {
    "clickID": ""
  },
  "global": {
    "page": {
      "language": "zh-CN",
      "brandCode": "HI",
      "primaryCategory": "Home",
      "pageType": "Benefits",
      "siteName": "HiltonChina",
      "version": "index"
    }
  }
}
```
<!-- slide -->
```json
// [Slide 3] Full Actual: 浏览器返回的完整 digitalData (供肉眼观察冗余)
{
  "click": {
    "clickID": ""
  },
  "global": {
    "page": {
      "language": "zh-CN",
      "brandCode": "HI",
      "primaryCategory": "Home",
      "pageType": "Benefits",
      "siteName": "HiltonChina",
      "version": "index"
    }
  }
}
```
````

### 💡 诊断详情
- **字段路径**: `click.clickID`
  - **问题**: Value mismatch (Expected "Home > btn_Honors benefit", Got "")
  - **对比**: 期望 `"Home > btn_Honors benefit"`，实际为 `""`。
- **字段路径**: `global.page.pageType`
  - **问题**: Value mismatch (Expected "Home", Got "Benefits")
  - **对比**: 期望 `"Home"`，实际为 `"Benefits"`。

**🛠️ 可能原因 (致 Dev):**

- **值不匹配**: 可能是由于大小写差异（如 zh-CN vs zh-cn）或 ID 前缀不一致导致。

---

## Ref 6: Track click on member enroll on homepage
**验证状态:** ✅ 通过 (PASS)

### 🔍 代码对比 (Carousel)
````carousel
```json
// [Slide 1] Expected: Spec 验收标准要求的代码
{
  "click": {
    "clickID": "Home > btn_Enroll"
  },
  "global": {
    "page": {
      "language": "zh-CN",
      "brandCode": "HI",
      "primaryCategory": "Home",
      "pageType": "Home",
      "siteName": "HiltonChina",
      "version": "index"
    }
  }
}
```
<!-- slide -->
```json
// [Slide 2] Actual (Subset): 实际抓取到的对应部分 (保持原始顺序)
{
  "click": {
    "clickID": "Home > btn_Enroll"
  },
  "global": {
    "page": {
      "language": "zh-CN",
      "brandCode": "HI",
      "primaryCategory": "Home",
      "pageType": "Home",
      "siteName": "HiltonChina",
      "version": "index"
    }
  }
}
```
<!-- slide -->
```json
// [Slide 3] Full Actual: 浏览器返回的完整 digitalData (供肉眼观察冗余)
{
  "click": {
    "clickID": "Home > btn_Enroll"
  },
  "global": {
    "page": {
      "language": "zh-CN",
      "brandCode": "HI",
      "primaryCategory": "Home",
      "pageType": "Home",
      "siteName": "HiltonChina",
      "version": "index"
    }
  }
}
```
````

> [!TIP]
> 所有 Spec 要求的关键结构和字段均已匹配成功。请滑至 Slide 3 审阅冗余部分。

---

## Ref 7: Track click on the campaign gallery on homepage
**验证状态:** ✅ 通过 (PASS)

### 🔍 代码对比 (Carousel)
````carousel
```json
// [Slide 1] Expected: Spec 验收标准要求的代码
{
  "click": {
    "clickID": "Home > btn_Campaign gallery"
  },
  "global": {
    "page": {
      "language": "zh-CN",
      "brandCode": "HI",
      "primaryCategory": "Home",
      "pageType": "Home",
      "siteName": "HiltonChina",
      "version": "index"
    }
  }
}
```
<!-- slide -->
```json
// [Slide 2] Actual (Subset): 实际抓取到的对应部分 (保持原始顺序)
{
  "click": {
    "clickID": "Home > btn_Campaign gallery"
  },
  "global": {
    "page": {
      "language": "zh-CN",
      "brandCode": "HI",
      "primaryCategory": "Home",
      "pageType": "Home",
      "siteName": "HiltonChina",
      "version": "index"
    }
  }
}
```
<!-- slide -->
```json
// [Slide 3] Full Actual: 浏览器返回的完整 digitalData (供肉眼观察冗余)
{
  "click": {
    "clickID": "Home > btn_Campaign gallery"
  },
  "global": {
    "page": {
      "language": "zh-CN",
      "brandCode": "HI",
      "primaryCategory": "Home",
      "pageType": "Home",
      "siteName": "HiltonChina",
      "version": "index"
    }
  }
}
```
````

> [!TIP]
> 所有 Spec 要求的关键结构和字段均已匹配成功。请滑至 Slide 3 审阅冗余部分。

---

## Ref 8: Track click on explore selection of top destination in top destination home page gallery
**验证状态:** ✅ 通过 (PASS)

### 🔍 代码对比 (Carousel)
````carousel
```json
// [Slide 1] Expected: Spec 验收标准要求的代码
{
  "click": {
    "clickID": "Home > btn_Top destination : Location"
  },
  "global": {
    "page": {
      "language": "zh-CN",
      "brandCode": "HI",
      "primaryCategory": "Home",
      "pageType": "Home",
      "siteName": "HiltonChina",
      "version": "index"
    }
  }
}
```
<!-- slide -->
```json
// [Slide 2] Actual (Subset): 实际抓取到的对应部分 (保持原始顺序)
{
  "click": {
    "clickID": "Home > btn_Top destination : Location"
  },
  "global": {
    "page": {
      "language": "zh-CN",
      "brandCode": "HI",
      "primaryCategory": "Home",
      "pageType": "Home",
      "siteName": "HiltonChina",
      "version": "index"
    }
  }
}
```
<!-- slide -->
```json
// [Slide 3] Full Actual: 浏览器返回的完整 digitalData (供肉眼观察冗余)
{
  "click": {
    "clickID": "Home > btn_Top destination : Location"
  },
  "global": {
    "page": {
      "language": "zh-CN",
      "brandCode": "HI",
      "primaryCategory": "Home",
      "pageType": "Home",
      "siteName": "HiltonChina",
      "version": "index"
    }
  }
}
```
````

> [!TIP]
> 所有 Spec 要求的关键结构和字段均已匹配成功。请滑至 Slide 3 审阅冗余部分。

---

## Ref 9: Track click on specific item in the Top Destination home page gallery?
**验证状态:** ❌ 未通过 (FAIL)

### 🔍 代码对比 (Carousel)
````carousel
```json
// [Slide 1] Expected: Spec 验收标准要求的代码
{
  "click": {
    "clickID": "Home > btn_Top destination : Card"
  },
  "global": {
    "page": {
      "language": "zh-CN",
      "brandCode": "HI",
      "primaryCategory": "Home",
      "pageType": "Home",
      "siteName": "HiltonChina",
      "version": "index"
    },
    "property": {
      "propertyCode": "{CTYHOCN}"
    }
  }
}
```
<!-- slide -->
```json
// [Slide 2] Actual (Subset): 实际抓取到的对应部分 (保持原始顺序)
{
  "click": {
    "clickID": "Home > btn_Top destination : Location"
  },
  "global": {
    "page": {
      "language": "zh-CN",
      "brandCode": "HI",
      "primaryCategory": "Home",
      "pageType": "Home",
      "siteName": "HiltonChina",
      "version": "index"
    }
  }
}
```
<!-- slide -->
```json
// [Slide 3] Full Actual: 浏览器返回的完整 digitalData (供肉眼观察冗余)
{
  "click": {
    "clickID": "Home > btn_Top destination : Location"
  },
  "global": {
    "page": {
      "language": "zh-CN",
      "brandCode": "HI",
      "primaryCategory": "Home",
      "pageType": "Home",
      "siteName": "HiltonChina",
      "version": "index"
    }
  }
}
```
````

### 💡 诊断详情
- **字段路径**: `click.clickID`
  - **问题**: Value mismatch (Expected "Home > btn_Top destination : Card", Got "Home > btn_Top destination : Location")
  - **对比**: 期望 `"Home > btn_Top destination : Card"`，实际为 `"Home > btn_Top destination : Location"`。
- **字段路径**: `global.property`
  - **问题**: Required field missing in actual data

**🛠️ 可能原因 (致 Dev):**

- **值不匹配**: 可能是由于大小写差异（如 zh-CN vs zh-cn）或 ID 前缀不一致导致。
- **字段丢失**: 交互后 digitalData 对象刷新，但 global.page 下的静态属性未被重新赋值。

---

## Ref 10: Track click on explore more in the Top Destination home page gallery?
**验证状态:** ❌ 未通过 (FAIL)

### 🔍 代码对比 (Carousel)
````carousel
```json
// [Slide 1] Expected: Spec 验收标准要求的代码
{
  "click": {
    "clickID": "Home > btn_Top destination : More"
  },
  "global": {
    "page": {
      "language": "zh-CN",
      "brandCode": "HI",
      "primaryCategory": "Home",
      "pageType": "Home",
      "siteName": "HiltonChina",
      "version": "index"
    }
  }
}
```
<!-- slide -->
```json
// [Slide 2] Actual (Subset): 实际抓取到的对应部分 (保持原始顺序)
{
  "click": {
    "clickID": ""
  },
  "global": {
    "page": {
      "language": "zh-CN",
      "brandCode": "HI",
      "primaryCategory": "Home",
      "pageType": "Home",
      "siteName": "HiltonChina",
      "version": "index"
    }
  }
}
```
<!-- slide -->
```json
// [Slide 3] Full Actual: 浏览器返回的完整 digitalData (供肉眼观察冗余)
{
  "click": {
    "clickID": ""
  },
  "global": {
    "page": {
      "language": "zh-CN",
      "brandCode": "HI",
      "primaryCategory": "Home",
      "pageType": "Home",
      "siteName": "HiltonChina",
      "version": "index"
    }
  }
}
```
````

### 💡 诊断详情
- **字段路径**: `click.clickID`
  - **问题**: Value mismatch (Expected "Home > btn_Top destination : More", Got "")
  - **对比**: 期望 `"Home > btn_Top destination : More"`，实际为 `""`。

**🛠️ 可能原因 (致 Dev):**

- **值不匹配**: 可能是由于大小写差异（如 zh-CN vs zh-cn）或 ID 前缀不一致导致。

---

## Ref 11: Track click on specific item of Travel Inspiration on Home Page
**验证状态:** ❌ 未通过 (FAIL)

### 🔍 代码对比 (Carousel)
````carousel
```json
// [Slide 1] Expected: Spec 验收标准要求的代码
{
  "click": {
    "clickID": "Home > btn_Travel inspiration"
  },
  "global": {
    "page": {
      "language": "zh-CN",
      "brandCode": "HI",
      "primaryCategory": "Home",
      "pageType": "Home",
      "siteName": "HiltonChina",
      "version": "index"
    }
  }
}
```
<!-- slide -->
```json
// [Slide 2] Actual (Subset): 实际抓取到的对应部分 (保持原始顺序)
{
  "click": {
    "clickID": ""
  },
  "global": {
    "page": {
      "language": "zh-CN",
      "brandCode": "HI",
      "primaryCategory": "Home",
      "pageType": "Home",
      "siteName": "HiltonChina",
      "version": "index"
    }
  }
}
```
<!-- slide -->
```json
// [Slide 3] Full Actual: 浏览器返回的完整 digitalData (供肉眼观察冗余)
{
  "click": {
    "clickID": ""
  },
  "global": {
    "page": {
      "language": "zh-CN",
      "brandCode": "HI",
      "primaryCategory": "Home",
      "pageType": "Home",
      "siteName": "HiltonChina",
      "version": "index"
    }
  }
}
```
````

### 💡 诊断详情
- **字段路径**: `click.clickID`
  - **问题**: Value mismatch (Expected "Home > btn_Travel inspiration", Got "")
  - **对比**: 期望 `"Home > btn_Travel inspiration"`，实际为 `""`。

**🛠️ 可能原因 (致 Dev):**

- **值不匹配**: 可能是由于大小写差异（如 zh-CN vs zh-cn）或 ID 前缀不一致导致。

---

## Ref 12: Track click of the specific item in New Opening Gallery on Home Page
**验证状态:** ❌ 未通过 (FAIL)

### 🔍 代码对比 (Carousel)
````carousel
```json
// [Slide 1] Expected: Spec 验收标准要求的代码
{
  "click": {
    "clickID": "Home > btn_New openings : Hotel card"
  },
  "global": {
    "page": {
      "language": "zh-CN",
      "brandCode": "HI",
      "primaryCategory": "Home",
      "pageType": "Home",
      "siteName": "HiltonChina",
      "version": "index"
    },
    "property": {
      "propertyCode": "{CTYHOCN}"
    }
  }
}
```
<!-- slide -->
```json
// [Slide 2] Actual (Subset): 实际抓取到的对应部分 (保持原始顺序)
{
  "click": {
    "clickID": ""
  },
  "global": {
    "page": {
      "language": "zh-CN",
      "brandCode": "HI",
      "primaryCategory": "Home",
      "pageType": "Home",
      "siteName": "HiltonChina",
      "version": "index"
    }
  }
}
```
<!-- slide -->
```json
// [Slide 3] Full Actual: 浏览器返回的完整 digitalData (供肉眼观察冗余)
{
  "click": {
    "clickID": ""
  },
  "global": {
    "page": {
      "language": "zh-CN",
      "brandCode": "HI",
      "primaryCategory": "Home",
      "pageType": "Home",
      "siteName": "HiltonChina",
      "version": "index"
    }
  }
}
```
````

### 💡 诊断详情
- **字段路径**: `click.clickID`
  - **问题**: Value mismatch (Expected "Home > btn_New openings : Hotel card", Got "")
  - **对比**: 期望 `"Home > btn_New openings : Hotel card"`，实际为 `""`。
- **字段路径**: `global.property`
  - **问题**: Required field missing in actual data

**🛠️ 可能原因 (致 Dev):**

- **值不匹配**: 可能是由于大小写差异（如 zh-CN vs zh-cn）或 ID 前缀不一致导致。
- **字段丢失**: 交互后 digitalData 对象刷新，但 global.page 下的静态属性未被重新赋值。

---

## Ref 13: Track click of explore more in New Opening Gallery on Home Page
**验证状态:** ✅ 通过 (PASS)

### 🔍 代码对比 (Carousel)
````carousel
```json
// [Slide 1] Expected: Spec 验收标准要求的代码
{
  "click": {
    "clickID": "Home > btn_New openings : Explore"
  },
  "global": {
    "page": {
      "language": "zh-CN",
      "brandCode": "HI",
      "primaryCategory": "Home",
      "pageType": "Home",
      "siteName": "HiltonChina",
      "version": "index"
    }
  }
}
```
<!-- slide -->
```json
// [Slide 2] Actual (Subset): 实际抓取到的对应部分 (保持原始顺序)
{
  "click": {
    "clickID": "Home > btn_New openings : Explore"
  },
  "global": {
    "page": {
      "language": "zh-CN",
      "brandCode": "HI",
      "primaryCategory": "Home",
      "pageType": "Home",
      "siteName": "HiltonChina",
      "version": "index"
    }
  }
}
```
<!-- slide -->
```json
// [Slide 3] Full Actual: 浏览器返回的完整 digitalData (供肉眼观察冗余)
{
  "click": {
    "clickID": "Home > btn_New openings : Explore"
  },
  "global": {
    "page": {
      "language": "zh-CN",
      "brandCode": "HI",
      "primaryCategory": "Home",
      "pageType": "Home",
      "siteName": "HiltonChina",
      "version": "index"
    }
  }
}
```
````

> [!TIP]
> 所有 Spec 要求的关键结构和字段均已匹配成功。请滑至 Slide 3 审阅冗余部分。

---

## Ref 14: Track click of wedding card on Home Page
**验证状态:** ✅ 通过 (PASS)

### 🔍 代码对比 (Carousel)
````carousel
```json
// [Slide 1] Expected: Spec 验收标准要求的代码
{
  "click": {
    "clickID": "Home > btn_Wedding"
  },
  "global": {
    "page": {
      "language": "zh-CN",
      "brandCode": "HI",
      "primaryCategory": "Home",
      "pageType": "Home",
      "siteName": "HiltonChina",
      "version": "index"
    }
  }
}
```
<!-- slide -->
```json
// [Slide 2] Actual (Subset): 实际抓取到的对应部分 (保持原始顺序)
{
  "click": {
    "clickID": "Home > btn_Wedding"
  },
  "global": {
    "page": {
      "language": "zh-CN",
      "brandCode": "HI",
      "primaryCategory": "Home",
      "pageType": "Home",
      "siteName": "HiltonChina",
      "version": "index"
    }
  }
}
```
<!-- slide -->
```json
// [Slide 3] Full Actual: 浏览器返回的完整 digitalData (供肉眼观察冗余)
{
  "click": {
    "clickID": "Home > btn_Wedding"
  },
  "global": {
    "page": {
      "language": "zh-CN",
      "brandCode": "HI",
      "primaryCategory": "Home",
      "pageType": "Home",
      "siteName": "HiltonChina",
      "version": "index"
    }
  }
}
```
````

> [!TIP]
> 所有 Spec 要求的关键结构和字段均已匹配成功。请滑至 Slide 3 审阅冗余部分。

---

## Ref 15: Track click of event card on home page
**验证状态:** ✅ 通过 (PASS)

### 🔍 代码对比 (Carousel)
````carousel
```json
// [Slide 1] Expected: Spec 验收标准要求的代码
{
  "click": {
    "clickID": "Home > btn_Event"
  },
  "global": {
    "page": {
      "language": "zh-CN",
      "brandCode": "HI",
      "primaryCategory": "Home",
      "pageType": "Home",
      "siteName": "HiltonChina",
      "version": "index"
    }
  }
}
```
<!-- slide -->
```json
// [Slide 2] Actual (Subset): 实际抓取到的对应部分 (保持原始顺序)
{
  "click": {
    "clickID": "Home > btn_Event"
  },
  "global": {
    "page": {
      "language": "zh-CN",
      "brandCode": "HI",
      "primaryCategory": "Home",
      "pageType": "Home",
      "siteName": "HiltonChina",
      "version": "index"
    }
  }
}
```
<!-- slide -->
```json
// [Slide 3] Full Actual: 浏览器返回的完整 digitalData (供肉眼观察冗余)
{
  "click": {
    "clickID": "Home > btn_Event"
  },
  "global": {
    "page": {
      "language": "zh-CN",
      "brandCode": "HI",
      "primaryCategory": "Home",
      "pageType": "Home",
      "siteName": "HiltonChina",
      "version": "index"
    }
  }
}
```
````

> [!TIP]
> 所有 Spec 要求的关键结构和字段均已匹配成功。请滑至 Slide 3 审阅冗余部分。

---

