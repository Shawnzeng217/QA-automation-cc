# Discover Clicks v5 — 测试报告

> **时间:** 2026-03-13T07:29:53.028Z  
> **CSV:** lls_qa_element.csv  
> **总计:** 31 | ✅ 6 | ❌ 2 | 🔍 3 | ⬜ 12 | ⏭ 8 | ⚠ 0

## 测试结果总览

| Ref | Section | Requirement | 状态 | 期望 clickID | 实际 clickID | 定位方式 | AEP pageViews | AEP linkClicks | AEP 异常 |
|-----|---------|-------------|------|-------------|-------------|---------|:---:|:---:|:---:|
| 1 | Home Page | Track every time user opens the Home Page | ✅ pass | - | - | - | 0 | 0 | ✅ |
| 19 | Campaign Page | Track every time user opens Campaign Page | ⏭ skip | - | 无 URL | - | - | - | - |
| 20 | Member Benefit | Track every time user opens Honors Benefit Page | ✅ pass | - | - | - | 0 | 0 | ✅ |
| 21 | ?Hotel Detail | Track every time user opens the Hotel Detail Page | ✅ pass | - | - | - | 1 | 0 | ✅ |
| 2 | Navigation Pane | Track clicks of top tags | ⬜ no_clickID | `Navigator > btn_{dynamic}` | 点击后未检测到 clickID | class列(class) | 0 | 0 | ✅ |
| 3 | Home Page | Track clicks of Home Page Banner | ✅ pass | `btn_Banner` | `btn_Banner` | class列(class) | 0 | 0 | ✅ |
| 4 | Home Page | Track click on Home Page "Search Hotel" Button | ✅ pass | `Home > btn_Search hotel` | `Home > btn_Search hotel` | class列(tag.class) | 0 | 0 | ✅ |
| 5 | Home Page | Track click on show more member benefit "Detailed  | ⬜ no_clickID | `Home > btn_Honors benefit` | 点击后未检测到 clickID | class列(class) | 0 | 0 | ✅ |
| 6 | Home Page | Track click on member enroll on homepage | ⬜ no_clickID | `Home > btn_Enroll` | 点击后未检测到 clickID | class列(class) | 0 | 0 | ✅ |
| 7 | Home Page | Track click on the campaign gallery on homepage | ⬜ no_clickID | `Home > btn_Campaign gallery` | 点击后未检测到 clickID | class列(class) | 0 | 0 | ✅ |
| 8 | Home Page | Track click on explore selection of top destinatio | ⬜ no_clickID | `Home > btn_Top destination : Location` | 点击后未检测到 clickID | class列(class) | 0 | 0 | ✅ |
| 9 | Home Page | Track click on specific item in the Top Destinatio | ⬜ no_clickID | `Home > btn_Top destination : Card` | 点击后未检测到 clickID | class列(class) | 0 | 0 | ✅ |
| 10 | Home Page | Track click on explore more in the Top Destination | ⬜ no_clickID | `Home > btn_Top destination : More` | 点击后未检测到 clickID | class列(tag.class) | 0 | 0 | ✅ |
| 11 | Home Page | Track click on specific item of Travel Inspiration | 🔍 not_found | `Home > btn_Travel inspiration` | 所有策略均未匹配到元素 | - | - | - | - |
| 12 | Home Page | Track click of the specific item in New Opening Ga | ⬜ no_clickID | `Home > btn_New openings : Hotel card` | 点击后未检测到 clickID | class列(tag.class) | 0 | 0 | ✅ |
| 13 | Home Page | Track click of explore more in New Opening Gallery | ⬜ no_clickID | `Home > btn_New openings : Explore` | 点击后未检测到 clickID | class列(tag.class) | 0 | 0 | ✅ |
| 14 | Home Page | Track click of wedding card on Home Page | ⬜ no_clickID | `Home > btn_Wedding` | 点击后未检测到 clickID | class列(class) | 0 | 0 | ✅ |
| 15 | Home Page | Track click of event card on home page | ⬜ no_clickID | `Home > btn_Event` | 点击后未检测到 clickID | class列(class) | 0 | 0 | ✅ |
| 16 | Search List | Track clicks of search hotel in Search List | ⚠️ mismatch | `Search Results > btn_Search_hotel` | `Home > btn_Search hotel` | class列(tag.class) | 0 | 1 | ✅ |
| 17 | Search List | Track clicks of member enroll in Search List | ✅ pass | `Search Results > btn_Enroll` | `Search Results > btn_Enroll` | class列(class) | 0 | 0 | ✅ |
| 18 | Search List | Track clicks of Hotel Details on Search List | ⬜ no_clickID | `Search Results > btn_Hotel` | 点击后未检测到 clickID | Name列 | 0 | 0 | ✅ |
| 22 | ?Hotel Detail? | Track click on member enroll on hotel detail page | ⚠️ mismatch | `Hotel Detail > btn_Enroll` | `Search Results > btn_Enroll` | class列(class) | 0 | 0 | ✅ |
| 23 | ?Hotel Detail? | Track clicks of hotel guide tiles | 🔍 not_found | `Hotel Detail > btn_Guide : {Dynamic}` | 所有策略均未匹配到元素 | - | - | - | - |
| 24 | ??Hotel Detail | Track click on pictures or view detail btn at the  | 🔍 not_found | `Hotel Detail > btn_Gallery` | 所有策略均未匹配到元素 | - | - | - | - |
| 25 | ??Hotel Detail | Track click on 房型介绍 | ⏭ skip | `Hotel Detail > btn_Room detail` | 无 URL | - | - | - | - |
| 26 | ??Hotel Detail | Track click on book now 立即预订 | ⏭ skip | `Hotel Detail > btn_Book` | 无 URL | - | - | - | - |
| 27 | ??Hotel Detail | Track click on view rate plan | ⏭ skip | `Hotel Detail > btn_Rate plan` | 无 URL | - | - | - | - |
| 28 | ??Hotel Detail | Track click on F&B | ⏭ skip | `Hotel Detail > btn_F&B` | 无 URL | - | - | - | - |
| 29 | ?Hotel Detail | Track click on facilities酒店设施 | ⏭ skip | `Hotel Detail > btn_Facilities` | 无 URL | - | - | - | - |
| 30 | ?Hotel Detail | Track click on wedding 婚宴 button on hotel detail p | ⏭ skip | `Hotel Detail > btn_Wedding` | 无 URL | - | - | - | - |
| 31 | ?Hotel Detail | Track click on event button on hotel detail page | ⏭ skip | `Hotel Detail > btn_Event` | 无 URL | - | - | - | - |

## 详细记录

### Ref 1 — ✅ pass

- **Section:** Home Page
- **Requirement:** Track every time user opens the Home Page
- **Description:** Triggered on China LLS Home Page load.
- **URL:** https://lls-uat.hilton.com.cn/zh-cn/
- **事件类型:** page_load
- **AEP 请求统计:** 总计 0 次, pageViews 0 次, linkClicks 0 次, 其它 0 次

### Ref 19 — ⏭ skip

- **Section:** Campaign Page
- **Requirement:** Track every time user opens Campaign Page
- **Description:** Triggered when opened campaign page
- **URL:** (无)
- **事件类型:** page_load
- **原因:** 无 URL

### Ref 20 — ✅ pass

- **Section:** Member Benefit
- **Requirement:** Track every time user opens Honors Benefit Page
- **Description:** Triggered when opened member benefits page
- **URL:** https://lls-uat.hilton.com.cn/zh-cn/member-benefits
- **事件类型:** page_load
- **AEP 请求统计:** 总计 13 次, pageViews 0 次, linkClicks 0 次, 其它 0 次

### Ref 21 — ✅ pass

- **Section:** ?Hotel Detail
- **Requirement:** Track every time user opens the Hotel Detail Page
- **Description:** Triggered on China LLS Hotel Detail Page loads
- **URL:** https://lls-uat.hilton.com.cn/zh-cn/hotels/SHAWAWA
- **事件类型:** page_load
- **AEP 请求统计:** 总计 5 次, pageViews 1 次, linkClicks 0 次, 其它 0 次

### Ref 2 — ⬜ no_clickID

- **Section:** Navigation Pane
- **Requirement:** Track clicks of top tags
- **Description:** Triggered when clicking Top Destination / Brand Explorer / New Opening / Member Benefit / APP Download.
- **URL:** https://lls-uat.hilton.com.cn/zh-cn/
- **事件类型:** click
- **期望 clickID:** `Navigator > btn_{dynamic}`
- **原因:** 点击后未检测到 clickID
- **定位策略:** class列(class) → .nav-link
- **元素 Tag:** A
- **元素 Class:** `nav-link`
- **元素文本:** 探索目的地
- **元素 Selector:** `#app > div.app-content > div.device-wrapper > div.pc-component-wrapper:nth-child(2) > div.home-pc > div.pc-nav-bar:nth-child(1) > div.pc-header:nth-child(1) > div.header-content > div.nav-links:nth-child(1) > a.nav-link:nth-child(1)`
- **AEP 请求统计:** 总计 0 次, pageViews 0 次, linkClicks 0 次, 其它 0 次

### Ref 3 — ✅ pass

- **Section:** Home Page
- **Requirement:** Track clicks of Home Page Banner
- **Description:** Triggered when clicking banner items (after page load).
- **URL:** https://lls-uat.hilton.com.cn/zh-cn/
- **事件类型:** click
- **期望 clickID:** `btn_Banner`
- **实际 clickID:** `btn_Banner`
- **捕获来源:** setter.digitalData
- **定位策略:** class列(class) → .hero-carousel-img
- **元素 Tag:** IMG
- **元素 Class:** `hero-carousel-img`
- **元素文本:** (无)
- **元素 Selector:** `#app > div.app-content > div.device-wrapper > div.pc-component-wrapper:nth-child(2) > div.home-pc > section.hero-section.banner-section > div.hero-carousel-wrapper:nth-child(1) > div.van-swipe.hero-carousel:nth-child(1) > div.van-swipe__track > div.van-swipe-item:nth-child(1) > img.hero-carousel-img`
- **AEP 请求统计:** 总计 0 次, pageViews 0 次, linkClicks 0 次, 其它 0 次

### Ref 4 — ✅ pass

- **Section:** Home Page
- **Requirement:** Track click on Home Page "Search Hotel" Button
- **Description:** Triggered when clicking Search.
- **URL:** https://lls-uat.hilton.com.cn/zh-cn/
- **事件类型:** click
- **期望 clickID:** `Home > btn_Search hotel`
- **实际 clickID:** `Home > btn_Search hotel`
- **捕获来源:** setter.digitalData
- **定位策略:** class列(tag.class) → button.search-button
- **元素 Tag:** BUTTON
- **元素 Class:** `search-button`
- **元素文本:** 查找酒店
- **元素 Selector:** `#app > div.app-content > div.device-wrapper > div.pc-component-wrapper:nth-child(2) > div.home-pc > section.hero-section.banner-section > div.search-section:nth-child(2) > div.search-hero-section > div.pc-nav-bar.is-sticky > div.search-form:nth-child(2) > div.search-content > div.filed-end:nth-child(3) > button.search-button`
- **AEP 请求统计:** 总计 0 次, pageViews 0 次, linkClicks 0 次, 其它 0 次

### Ref 5 — ⬜ no_clickID

- **Section:** Home Page
- **Requirement:** Track click on show more member benefit "Detailed Benefit"
- **Description:** Triggered when clicking more benefit.
- **URL:** https://lls-uat.hilton.com.cn/zh-cn/
- **事件类型:** click
- **期望 clickID:** `Home > btn_Honors benefit`
- **原因:** 点击后未检测到 clickID
- **定位策略:** class列(class) → .more-link
- **元素 Tag:** A
- **元素 Class:** `more-link`
- **元素文本:** 更多权益
- **元素 Selector:** `#app > div.app-content > div.device-wrapper > div.pc-component-wrapper:nth-child(2) > div.home-pc > div.homeMain:nth-child(2) > section.membership-benefits-pc.section-wrapper-box-pc:nth-child(1) > div.benefits-content > div.benefits-header:nth-child(1) > div.header-text:nth-child(1) > div.header-text-content > a.more-link`
- **AEP 请求统计:** 总计 0 次, pageViews 0 次, linkClicks 0 次, 其它 0 次

### Ref 6 — ⬜ no_clickID

- **Section:** Home Page
- **Requirement:** Track click on member enroll on homepage
- **Description:** Triggered when clicking “Become Member”.
- **URL:** https://lls-uat.hilton.com.cn/zh-cn/
- **事件类型:** click
- **期望 clickID:** `Home > btn_Enroll`
- **原因:** 点击后未检测到 clickID
- **定位策略:** class列(class) → .join-button
- **元素 Tag:** A
- **元素 Class:** `join-button`
- **元素文本:** 成为会员
- **元素 Selector:** `#app > div.app-content > div.device-wrapper > div.pc-component-wrapper:nth-child(2) > div.home-pc > div.homeMain:nth-child(2) > section.membership-benefits-pc.section-wrapper-box-pc:nth-child(1) > div.benefits-content > div.benefits-header:nth-child(1) > div.benefits-footer.join-button-back:nth-child(2) > a.join-button`
- **AEP 请求统计:** 总计 0 次, pageViews 0 次, linkClicks 0 次, 其它 0 次

### Ref 7 — ⬜ no_clickID

- **Section:** Home Page
- **Requirement:** Track click on the campaign gallery on homepage
- **Description:** Triggered when clicking a specific campaign item.
- **URL:** https://lls-uat.hilton.com.cn/zh-cn/
- **事件类型:** click
- **期望 clickID:** `Home > btn_Campaign gallery`
- **原因:** 点击后未检测到 clickID
- **定位策略:** class列(class) → .offer-card-wrapper
- **元素 Tag:** DIV
- **元素 Class:** `offer-card-wrapper`
- **元素文本:** 会员尊享畅享低至75折餐饮优惠*赏味此刻 会员臻享了解详情
- **元素 Selector:** `#app > div.app-content > div.device-wrapper > div.pc-component-wrapper:nth-child(2) > div.home-pc > div.homeMain:nth-child(2) > section.exclusive-offers-section:nth-child(2) > div.section-container > div.offers-carousel-wrapper.section-wrapper-box-pc > div.offers-carousel-wrapper-main > div.offers-scroll-container > div.offers-group > div.offer-card-wrapper:nth-child(1)`
- **AEP 请求统计:** 总计 0 次, pageViews 0 次, linkClicks 0 次, 其它 0 次

### Ref 8 — ⬜ no_clickID

- **Section:** Home Page
- **Requirement:** Track click on explore selection of top destination in top destination home page gallery
- **Description:** Triggered when clicking Explore Destination.
- **URL:** https://lls-uat.hilton.com.cn/zh-cn/
- **事件类型:** click
- **期望 clickID:** `Home > btn_Top destination : Location`
- **原因:** 点击后未检测到 clickID
- **定位策略:** class列(class) → .explore-button
- **元素 Tag:** A
- **元素 Class:** `explore-button`
- **元素文本:** 探索上海
- **元素 Selector:** `#app > div.app-content > div.device-wrapper > div.pc-component-wrapper:nth-child(2) > div.home-pc > div.homeMain:nth-child(2) > div.city-showcase-panel:nth-child(1) > div.panel-content:nth-child(2) > div.cityContent.section-wrapper-boxL-pc.city-content-active:nth-child(2) > div.city-info:nth-child(1) > a.explore-button:nth-child(1)`
- **AEP 请求统计:** 总计 0 次, pageViews 0 次, linkClicks 0 次, 其它 0 次

### Ref 9 — ⬜ no_clickID

- **Section:** Home Page
- **Requirement:** Track click on specific item in the Top Destination home page gallery
- **Description:** Triggered when clicking a specific destination item.
- **URL:** https://lls-uat.hilton.com.cn/zh-cn/
- **事件类型:** click
- **期望 clickID:** `Home > btn_Top destination : Card`
- **原因:** 点击后未检测到 clickID
- **定位策略:** class列(class) → .hotel-card
- **元素 Tag:** ARTICLE
- **元素 Class:** `hotel-card card-source-pc`
- **元素文本:** 上海外滩华尔道夫酒店地处外滩二号，位于外滩核心地带
- **元素 Selector:** `#app > div.app-content > div.device-wrapper > div.pc-component-wrapper:nth-child(2) > div.home-pc > div.homeMain:nth-child(2) > div.city-showcase-panel:nth-child(1) > div.panel-content:nth-child(2) > div.cityContent.section-wrapper-boxL-pc.city-content-active:nth-child(2) > div.card-list-wrapper:nth-child(2) > div.card-list:nth-child(1) > article.hotel-card.card-source-pc:nth-child(1)`
- **AEP 请求统计:** 总计 0 次, pageViews 0 次, linkClicks 0 次, 其它 0 次

### Ref 10 — ⬜ no_clickID

- **Section:** Home Page
- **Requirement:** Track click on explore more in the Top Destination home page gallery
- **Description:** Triggered when clicking Explore more.
- **URL:** https://lls-uat.hilton.com.cn/zh-cn/
- **事件类型:** click
- **期望 clickID:** `Home > btn_Top destination : More`
- **原因:** 点击后未检测到 clickID
- **定位策略:** class列(tag.class) → a.more-link
- **元素 Tag:** A
- **元素 Class:** `more-link`
- **元素文本:** 更多权益
- **元素 Selector:** `#app > div.app-content > div.device-wrapper > div.pc-component-wrapper:nth-child(2) > div.home-pc > div.homeMain:nth-child(2) > section.membership-benefits-pc.section-wrapper-box-pc:nth-child(1) > div.benefits-content > div.benefits-header:nth-child(1) > div.header-text:nth-child(1) > div.header-text-content > a.more-link`
- **AEP 请求统计:** 总计 0 次, pageViews 0 次, linkClicks 0 次, 其它 0 次

### Ref 11 — 🔍 not_found

- **Section:** Home Page
- **Requirement:** Track click on specific item of Travel Inspiration on Home Page
- **Description:** Triggered when clicking a Travel Inspiration link.
- **URL:** https://lls-uat.hilton.com.cn/zh-cn/
- **事件类型:** click
- **期望 clickID:** `Home > btn_Travel inspiration`
- **原因:** 所有策略均未匹配到元素
- **尝试的策略:**
  - class列(tag.class): card-content.content-visibal
  - Description推断: Travel Inspiration link

### Ref 12 — ⬜ no_clickID

- **Section:** Home Page
- **Requirement:** Track click of the specific item in New Opening Gallery on Home Page
- **Description:** Triggered when clicking “check details” on a hotel card.
- **URL:** https://lls-uat.hilton.com.cn/zh-cn/
- **事件类型:** click
- **期望 clickID:** `Home > btn_New openings : Hotel card`
- **原因:** 点击后未检测到 clickID
- **定位策略:** class列(tag.class) → a.button.detail-button
- **元素 Tag:** A
- **元素 Class:** `button detail-button`
- **元素文本:** 查看详情
- **元素 Selector:** `#app > div.app-content > div.device-wrapper > div.pc-component-wrapper:nth-child(2) > div.home-pc > div.homeMain:nth-child(2) > section.new-hotels-section:nth-child(3) > div.section-container > div.hotels-scroll-wrapper.section-wrapper-boxL-pc:nth-child(1) > div.hotels-scroll-container > div.hotels-scroll-content > div.hotels-list-horizontal > div.first-card-wrapper-horizontal:nth-child(1) > div.hotel-card.card-source-app > div.hotel-info:nth-child(2) > div.hotel-footer:nth-child(3) > div.btn-box > a.button.detail-button:nth-child(1)`
- **AEP 请求统计:** 总计 0 次, pageViews 0 次, linkClicks 0 次, 其它 0 次

### Ref 13 — ⬜ no_clickID

- **Section:** Home Page
- **Requirement:** Track click of explore more in New Opening Gallery on Home Page
- **Description:** Triggered when clicking Explore more in New Opening gallery.
- **URL:** https://lls-uat.hilton.com.cn/zh-cn/
- **事件类型:** click
- **期望 clickID:** `Home > btn_New openings : Explore`
- **原因:** 点击后未检测到 clickID
- **定位策略:** class列(tag.class) → a.explore-button
- **元素 Tag:** A
- **元素 Class:** `explore-button`
- **元素文本:** 探索上海
- **元素 Selector:** `#app > div.app-content > div.device-wrapper > div.pc-component-wrapper:nth-child(2) > div.home-pc > div.homeMain:nth-child(2) > div.city-showcase-panel:nth-child(1) > div.panel-content:nth-child(2) > div.cityContent.section-wrapper-boxL-pc.city-content-active:nth-child(2) > div.city-info:nth-child(1) > a.explore-button:nth-child(1)`
- **AEP 请求统计:** 总计 0 次, pageViews 0 次, linkClicks 0 次, 其它 0 次

### Ref 14 — ⬜ no_clickID

- **Section:** Home Page
- **Requirement:** Track click of wedding card on Home Page
- **Description:** Triggered when clicking Wedding card on Home.
- **URL:** https://lls-uat.hilton.com.cn/zh-cn/
- **事件类型:** click
- **期望 clickID:** `Home > btn_Wedding`
- **原因:** 点击后未检测到 clickID
- **定位策略:** class列(class) → .event-card
- **元素 Tag:** ARTICLE
- **元素 Class:** `event-card`
- **元素文本:** 婚礼开启婚礼的永恒序章
- **元素 Selector:** `#app > div.app-content > div.device-wrapper > div.pc-component-wrapper:nth-child(2) > div.home-pc > div.homeMain:nth-child(2) > section.meetings-events.section-wrapper-box-pc:nth-child(4) > div.meetings-events__content > div.horizontal-scroll.meetings-events__cards.draggable:nth-child(2) > div.scroll-content > article.event-card:nth-child(1)`
- **AEP 请求统计:** 总计 0 次, pageViews 0 次, linkClicks 0 次, 其它 0 次

### Ref 15 — ⬜ no_clickID

- **Section:** Home Page
- **Requirement:** Track click of event card on home page
- **Description:** Triggered when clicking Event card on Home.
- **URL:** https://lls-uat.hilton.com.cn/zh-cn/
- **事件类型:** click
- **期望 clickID:** `Home > btn_Event`
- **原因:** 点击后未检测到 clickID
- **定位策略:** class列(class) → .event-card
- **元素 Tag:** ARTICLE
- **元素 Class:** `event-card`
- **元素文本:** 婚礼开启婚礼的永恒序章
- **元素 Selector:** `#app > div.app-content > div.device-wrapper > div.pc-component-wrapper:nth-child(2) > div.home-pc > div.homeMain:nth-child(2) > section.meetings-events.section-wrapper-box-pc:nth-child(4) > div.meetings-events__content > div.horizontal-scroll.meetings-events__cards.draggable:nth-child(2) > div.scroll-content > article.event-card:nth-child(1)`
- **AEP 请求统计:** 总计 0 次, pageViews 0 次, linkClicks 0 次, 其它 0 次

### Ref 16 — ⚠️ mismatch

- **Section:** Search List
- **Requirement:** Track clicks of search hotel in Search List
- **Description:** Triggered when clicking Search.
- **URL:** https://lls-uat.hilton.com.cn/zh-cn/search?keyword=%E4%B8%8A%E6%B5%B7
- **事件类型:** click
- **期望 clickID:** `Search Results > btn_Search_hotel`
- **实际 clickID:** `Home > btn_Search hotel`
- **捕获来源:** satellite.track
- **定位策略:** class列(tag.class) → button.search-button
- **元素 Tag:** BUTTON
- **元素 Class:** `search-button`
- **元素文本:** 查找酒店
- **元素 Selector:** `#app > div.app-content > div.device-wrapper > div.pc-component-wrapper:nth-child(2) > div.home-pc > section.hero-section.banner-section > div.search-section:nth-child(2) > div.search-hero-section > div.pc-nav-bar.is-sticky > div.search-form:nth-child(2) > div.search-content > div.filed-end:nth-child(3) > button.search-button`
- **AEP 请求统计:** 总计 4 次, pageViews 0 次, linkClicks 1 次, 其它 0 次

### Ref 17 — ✅ pass

- **Section:** Search List
- **Requirement:** Track clicks of member enroll in Search List
- **Description:** Triggered when clicking “Become Member”.
- **URL:** https://lls-uat.hilton.com.cn/zh-cn/search?keyword=%E4%B8%8A%E6%B5%B7
- **事件类型:** click
- **期望 clickID:** `Search Results > btn_Enroll`
- **实际 clickID:** `Search Results > btn_Enroll`
- **捕获来源:** satellite.track
- **定位策略:** class列(class) → .join-button
- **元素 Tag:** SPAN
- **元素 Class:** `join-button`
- **元素文本:** 成为会员
- **元素 Selector:** `#app > div.app-content > div.device-wrapper > div.pc-component-wrapper:nth-child(2) > div.search-list-pc > section.search-controls.section-wrapper-box-pc > div.benefits-footer.join-button-back.benefits-footer-list:nth-child(2) > span.join-button`
- **AEP 请求统计:** 总计 0 次, pageViews 0 次, linkClicks 0 次, 其它 0 次

### Ref 18 — ⬜ no_clickID

- **Section:** Search List
- **Requirement:** Track clicks of Hotel Details on Search List
- **Description:** Triggered when clicking “check details” on a hotel card.
- **URL:** https://lls-uat.hilton.com.cn/zh-cn/search?keyword=%E4%B8%8A%E6%B5%B7
- **事件类型:** click
- **期望 clickID:** `Search Results > btn_Hotel`
- **原因:** 点击后未检测到 clickID
- **定位策略:** Name列 → 查看详情
- **元素 Tag:** A
- **元素 Class:** `button detail-button`
- **元素文本:** 查看详情
- **元素 Selector:** `#app > div.app-content > div.device-wrapper > div.pc-component-wrapper:nth-child(2) > div.search-list-pc > section.search-controls.section-wrapper-box-pc > section.list-mode > div.list-scroll > div.hotel-card.card-source-pc:nth-child(1) > div.hotel-card-content:nth-child(2) > div.hotel-footer:nth-child(2) > div.btn-box:nth-child(2) > a.button.detail-button:nth-child(1)`
- **AEP 请求统计:** 总计 0 次, pageViews 0 次, linkClicks 0 次, 其它 0 次

### Ref 22 — ⚠️ mismatch

- **Section:** ?Hotel Detail?
- **Requirement:** Track click on member enroll on hotel detail page
- **Description:** Triggered when clicking “Become Member”.
- **URL:** https://lls-uat.hilton.com.cn/zh-cn/hotels/SHAWAWA
- **事件类型:** click
- **期望 clickID:** `Hotel Detail > btn_Enroll`
- **实际 clickID:** `Search Results > btn_Enroll`
- **捕获来源:** satellite.track
- **定位策略:** class列(class) → .join-button
- **元素 Tag:** SPAN
- **元素 Class:** `join-button`
- **元素文本:** 成为会员
- **元素 Selector:** `#app > div.app-content > div.device-wrapper > div.pc-component-wrapper:nth-child(2) > div.search-list-pc > section.search-controls.section-wrapper-box-pc > div.benefits-footer.join-button-back.benefits-footer-list:nth-child(2) > span.join-button`
- **AEP 请求统计:** 总计 0 次, pageViews 0 次, linkClicks 0 次, 其它 0 次

### Ref 23 — 🔍 not_found

- **Section:** ?Hotel Detail?
- **Requirement:** Track clicks of hotel guide tiles
- **Description:** Triggered when clicking 
Overview, Special Offers, Transportation Guide, Dining, Facilities, Meetings & Banquets, Policies
- **URL:** https://lls-uat.hilton.com.cn/zh-cn/hotels/SHAWAWA
- **事件类型:** click
- **期望 clickID:** `Hotel Detail > btn_Guide : {Dynamic}`
- **原因:** 所有策略均未匹配到元素
- **尝试的策略:**
  - class列(class): .hero-nav-item

### Ref 24 — 🔍 not_found

- **Section:** ??Hotel Detail
- **Requirement:** Track click on pictures or view detail btn at the top of hotel detail page
- **Description:** Triggered when clicking on pictures or view detail btn at the top of hotel detail page
- **URL:** https://lls-uat.hilton.com.cn/zh-cn/hotels/SHAWAWA
- **事件类型:** click
- **期望 clickID:** `Hotel Detail > btn_Gallery`
- **原因:** 所有策略均未匹配到元素
- **尝试的策略:**
  - class列(class): .img-view-button
  - Description推断: pictures or view detail btn

### Ref 25 — ⏭ skip

- **Section:** ??Hotel Detail
- **Requirement:** Track click on 房型介绍
- **Description:** Triggered when clicking on 房型介绍 room detail
- **URL:** (无)
- **事件类型:** click
- **期望 clickID:** `Hotel Detail > btn_Room detail`
- **原因:** 无 URL

### Ref 26 — ⏭ skip

- **Section:** ??Hotel Detail
- **Requirement:** Track click on book now 立即预订
- **Description:** Triggered when clicking on btn 立即预订 book now on hotel detail page or room detail page
- **URL:** (无)
- **事件类型:** click
- **期望 clickID:** `Hotel Detail > btn_Book`
- **原因:** 无 URL

### Ref 27 — ⏭ skip

- **Section:** ??Hotel Detail
- **Requirement:** Track click on view rate plan
- **Description:** Triggered when clicking on btn 查看房价 view rate plan
- **URL:** (无)
- **事件类型:** click
- **期望 clickID:** `Hotel Detail > btn_Rate plan`
- **原因:** 无 URL

### Ref 28 — ⏭ skip

- **Section:** ??Hotel Detail
- **Requirement:** Track click on F&B
- **Description:** Triggered when clicking on cards on F&B section
- **URL:** (无)
- **事件类型:** click
- **期望 clickID:** `Hotel Detail > btn_F&B`
- **原因:** 无 URL

### Ref 29 — ⏭ skip

- **Section:** ?Hotel Detail
- **Requirement:** Track click on facilities酒店设施
- **Description:** Triggered when clicking on hotel facility card
- **URL:** (无)
- **事件类型:** click
- **期望 clickID:** `Hotel Detail > btn_Facilities`
- **原因:** 无 URL

### Ref 30 — ⏭ skip

- **Section:** ?Hotel Detail
- **Requirement:** Track click on wedding 婚宴 button on hotel detail page
- **Description:** Triggered when clicking on wedding detail on hotel detail page
- **URL:** (无)
- **事件类型:** click
- **期望 clickID:** `Hotel Detail > btn_Wedding`
- **原因:** 无 URL

### Ref 31 — ⏭ skip

- **Section:** ?Hotel Detail
- **Requirement:** Track click on event button on hotel detail page
- **Description:** Triggered when clicking on event detail on hotel detail page
- **URL:** (无)
- **事件类型:** click
- **期望 clickID:** `Hotel Detail > btn_Event`
- **原因:** 无 URL

## ✅ AEP 请求正常

所有已监控的用例 AEP Web SDK 请求均为 1:1 触发比，未检测到重复发送。

