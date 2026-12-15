# Big Money Online — Card Inventory (`CARDS.md`)

Every card in play is stored in [`data/cards.json`](data/cards.json) and [`data/biz-news.json`](data/biz-news.json).  
Items marked **CUSTOM** (`"custom": true` in JSON) were added so every industry has balanced tiers and Stock Certificates, or use rulebook-derived placeholder fine amounts. Replace them with official physical box card data when available.

---

## 1. Start-Up Assets (`$5Z`, free at Setup)

| ID | Name | Industry | Value | Status |
| :--- | :--- | :--- | :---: | :--- |
| `startup_drone_racing` | Drone Racing League | Sports | `$5Z` | Verified |
| `startup_food_fleet` | Food Fleet Truck | Food | `$5Z` | Verified |
| `startup_luxury_limo` | Luxury Limo Service | Travel | `$5Z` | Verified |
| `startup_high_fashion` | High Fashion Magazine | Entertainment | `$5Z` | Verified |
| `startup_video_game` | Video Game Studio | Technology | `$5Z` | Verified |

---

## 2. Property Assets (Gold-Backed)

| ID | Name | Industry | Cost / Income | Status |
| :--- | :--- | :--- | :---: | :--- |
| `prop_skate_park` | Ultimate Skate Park | Sports | `$5Z` | Verified |
| `prop_floating_stadium` | Floating Stadium | Sports | `$10Z` | Verified |
| `prop_snowboard_course` | Extreme Snowboard Course | Sports | `$10Z` | Verified |
| `prop_pro_soccer` | Pro Soccer Team | Sports | `$15Z` | Verified |
| `prop_rotating_restaurant` | Rotating Restaurant | Food | `$5Z` | Verified |
| `prop_agricultural_dome` | Agricultural Dome | Food | `$10Z` | Verified |
| `prop_candy_factory` | Candy Factory | Food | `$15Z` | Verified |
| `prop_underwater_hotel` | Underwater Hotel | Travel | `$5Z` | Verified |
| `prop_private_island` | Private Island Resort | Travel | `$10Z` | Verified |
| `prop_sky_cable_car` | Sky Cable Car | Travel | `$15Z` | **CUSTOM** (`custom: true`) |
| `prop_opera_house` | Opera House | Entertainment | `$5Z` | Verified |
| `prop_rock_festival` | Rock Music Festival | Entertainment | `$10Z` | Verified |
| `prop_movie_studio` | Major Movie Studio | Entertainment | `$15Z` | Verified |
| `prop_electric_car` | Electric Car Plant | Technology | `$5Z` | Verified |
| `prop_robotics_lab` | Advanced Robotics Lab | Technology | `$10Z` | Verified |
| `prop_space_port` | International Space Port | Technology | `$15Z` | Verified |

---

## 3. Stock Certificates (Gold-Backed, Discard When Used)

| ID | Name | Industry | Pay | Collect | Status |
| :--- | :--- | :--- | :---: | :---: | :--- |
| `stock_athletic_shoe` | Athletic Shoe Brand | Sports | `$40Z` | `$80Z` | Verified |
| `stock_fitness_gear` | Fitness Gear Co. | Sports | `$30Z` | `$60Z` | **CUSTOM** (`custom: true`) |
| `stock_frozen_treats` | Frozen Treats Inc. | Food | `$30Z` | `$60Z` | **CUSTOM** (`custom: true`) |
| `stock_gourmet_sauce` | Gourmet Sauce Brand | Food | `$40Z` | `$80Z` | **CUSTOM** (`custom: true`) |
| `stock_island_airlines` | Island Airlines | Travel | `$40Z` | `$80Z` | **CUSTOM** (`custom: true`) |
| `stock_grand_hotel_chain` | Grand Hotel Chain | Travel | `$30Z` | `$60Z` | **CUSTOM** (`custom: true`) |
| `stock_book_publisher` | Book Publisher | Entertainment | `$30Z` | `$60Z` | Verified |
| `stock_record_label` | Record Label | Entertainment | `$50Z` | `$100Z` | Verified |
| `stock_streaming_network` | Streaming Network | Entertainment | `$40Z` | `$80Z` | **CUSTOM** (`custom: true`) |
| `stock_smartphone_maker` | Smartphone Maker | Technology | `$50Z` | `$100Z` | **CUSTOM** (`custom: true`) |
| `stock_cloud_software` | Cloud Software Co. | Technology | `$30Z` | `$60Z` | **CUSTOM** (`custom: true`) |

---

## 4. Biz News Cards

| ID | Title | Effect Summary | Status |
| :--- | :--- | :--- | :--- |
| `biz_travel_crash` | TRAVEL CRASH | All players pay `$15Z` for each Travel Asset. | Verified |
| `biz_food_crash` | FOOD CRASH | All players pay `$15Z` for each Food Asset. | Verified |
| `biz_economy_slump` | ECONOMY SLUMP | All players pay `$10Z` for each Asset owned. | Verified |
| `biz_sports_crash` | SPORTS CRASH | All players pay `$15Z` for each Sports Asset. | **CUSTOM** (`custom: true`) |
| `biz_entertainment_crash` | ENTERTAINMENT CRASH | All players pay `$15Z` for each Entertainment Asset. | **CUSTOM** (`custom: true`) |
| `biz_tech_crash` | TECHNOLOGY CRASH | All players pay `$15Z` for each Technology Asset. | **CUSTOM** (`custom: true`) |
| `biz_antitrust_fine` | ANTITRUST FINE | Pay `$5Z` per Asset in largest industry (tie: choose). | **CUSTOM** (`custom: true`, placeholder `$5Z`) |
| `biz_bubble_burst` | BUBBLE BURST | Roll Industry Die (reroll Biz News); pay `$10Z` per Asset. | **CUSTOM** (`custom: true`, placeholder `$10Z`) |
| `biz_demerger` | DEMERGER | Roll Industry Die (reroll Biz News); discard 1 Asset (tie: choose). | **CUSTOM** (`custom: true`, rulebook wording) |
| `biz_liquidation` | LIQUIDATION | Roll Industry Die (reroll Biz News); player(s) with most discard all. | **CUSTOM** (`custom: true`, rulebook wording) |
| `biz_global_recession` | GLOBAL RECESSION | Pay `$10Z` per industry owned (max `$50Z`). | **CUSTOM** (`custom: true`, placeholder `$10Z`) |
