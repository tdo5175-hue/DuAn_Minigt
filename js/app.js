/**
 * MINI GT STORE - CLIENT APPLICATION JAVASCRIPT
 * Xử lý: Danh mục, Lọc sản phẩm, Pre-order countdown, Giỏ hàng, Đặt cọc,
 * Đăng nhập Gmail/Google, Tra cứu đơn hàng, Quick view, VietQR
 */

// =====================================================================
// 1. DỮ LIỆU MẪU ĐẦY ĐỦ (FALLBACK DATA KHI MỞ TRỰC TIẾP FILE:// HOẶC OFFLINE)
// =====================================================================
const FALLBACK_PRODUCTS = (typeof window !== 'undefined' && window.api && typeof window.api.getSharedProducts === 'function')
  ? window.api.getSharedProducts()
  : [
    {
      id: 2, ProductId: 2, Sku: "MGT01413", CarNumber: "1413",
      Name: "Aston Martin AMR24 #18 Lance Stroll F1 Las Vegas GP",
      Slug: "aston-martin-amr24-18-lance-stroll-las-vegas-gp",
      CategoryId: 2, CategorySlug: "f1-racing", CategoryName: "Formula 1 Racing",
      Brand: "MINI GT", Scale: "1:64", PackagingType: "both",
      PriceBox: 380000, PriceCard: 440000, DiscountPercent: 10,
      Price: 342000, OldPrice: 380000,
      DepositAmount: 0, DepositPercent: 0,
      ExpectedDelivery: "Tháng 11/2026",
      EditionNote: "LHD Edition (Verified 2026)",
      PreOrderDeadline: null,
      Stock: 22, StockBox: 13, StockCard: 9,
      ImageUrl: "/api/images/86",
      CardImageUrl: "/api/images/85",
      Images: ["/api/images/86","/api/images/85","/api/images/23","/api/images/25"],
      Description: "Bản quyền Aston Martin F1 Team chính hãng TSM-Model\nLưu ý bản Card sẽ là mã MGT1114",
      Status: "in_stock", IsFeatured: 1, IsNew: 1,
      soldCount: 3, soldBox: 2, soldCard: 1
    },
    {
      id: 3, ProductId: 3, Sku: "MGT01396", CarNumber: "1396",
      Name: "Aston Martin AMR24 #14 Fernando Alonso 2024 F1 Las Vegas GP",
      Slug: "aston-martin-amr24-14-fernando-alonso-las-vegas-gp",
      CategoryId: 2, CategorySlug: "f1-racing", CategoryName: "Formula 1 Racing",
      Brand: "MINI GT", Scale: "1:64", PackagingType: "both",
      PriceBox: 420000, PriceCard: 480000, DiscountPercent: 0,
      Price: 420000, OldPrice: null,
      DepositAmount: 0, DepositPercent: 0,
      ExpectedDelivery: "Tháng 11/2026",
      EditionNote: "Bản Đua Đêm Las Vegas GP",
      PreOrderDeadline: null,
      Stock: 19, StockBox: 12, StockCard: 7,
      ImageUrl: "/api/images/26",
      CardImageUrl: "/api/images/84",
      Images: ["/api/images/26","/api/images/27","/api/images/84"],
      Description: "Phiên bản xe đua F1 của huyền thoại Fernando Alonso #14 tại chặng đua đêm Las Vegas 2024.\nLưu ý bản Card sẽ là Mã MGT1113",
      Status: "in_stock", IsFeatured: 1, IsNew: 1,
      soldCount: 6, soldBox: 6, soldCard: 0
    },
    {
      id: 4, ProductId: 4, Sku: "MGT00550", CarNumber: "550",
      Name: "Oracle Red Bull Racing RB18 #1 Max Verstappen 2022 Monaco GP",
      Slug: "oracle-red-bull-racing-rb18-1-max-verstappen-monaco-gp",
      CategoryId: 2, CategorySlug: "f1-racing", CategoryName: "Formula 1 Racing",
      Brand: "MINI GT", Scale: "1:64", PackagingType: "both",
      PriceBox: 820000, PriceCard: 1080000, DiscountPercent: 10,
      Price: 738000, OldPrice: 820000,
      DepositAmount: 0, DepositPercent: 0,
      ExpectedDelivery: "Tháng 5/2025",
      EditionNote: "World Champion Edition • Box & Card",
      PreOrderDeadline: null,
      Stock: 10, StockBox: 6, StockCard: 4,
      ImageUrl: "image/f1_redbull.jpg",
      CardImageUrl: "/api/images/54",
      Images: ["image/f1_redbull.jpg","/api/images/54"],
      Description: "Chiếc xe vô địch thế giới F1 Red Bull RB18 #1 của Max Verstappen với chi tiết khí động học tỉ lệ 1:64 sắc nét.",
      Status: "in_stock", IsFeatured: 1, IsNew: 1,
      soldCount: 9, soldBox: 8, soldCard: 1
    },
    {
      id: 5, ProductId: 5, Sku: "MGT01055", CarNumber: "1055",
      Name: "LB★WORKS Lamborghini Huracán GT Gravity Racing",
      Slug: "lb-works-lamborghini-huracan-gt-gravity-racing-5",
      CategoryId: 1, CategorySlug: "liberty-walk", CategoryName: "Liberty Walk LBWK",
      Brand: "MINI GT", Scale: "1:64", PackagingType: "both",
      PriceBox: 350000, PriceCard: 410000, DiscountPercent: 5,
      Price: 333000, OldPrice: 350000,
      DepositAmount: 0, DepositPercent: 0,
      ExpectedDelivery: "Tháng 8/2025",
      EditionNote: "Liberty Walk Widebody #5",
      PreOrderDeadline: null,
      Stock: 13, StockBox: 5, StockCard: 8,
      ImageUrl: "image/mgt01055.webp",
      CardImageUrl: "/api/images/55",
      Images: ["image/mgt01055.webp","/api/images/55"],
      Description: "Siêu phẩm độ thân rộng Liberty Walk Lamborghini Huracán GT màu tím xanh Gravity Racing cực kỳ nổi bật.",
      Status: "in_stock", IsFeatured: 1, IsNew: 1,
      soldCount: 4, soldBox: 3, soldCard: 1
    },
    {
      id: 6, ProductId: 6, Sku: "MGT01143", CarNumber: "1143",
      Name: "Porsche 911 GT3 R #77 AO Racing \"Skeleton\" 2024 IMSA Petit Le Mans",
      Slug: "porsche-911-gt3-r-77-ao-racing-skeleton-2024-imsa",
      CategoryId: 3, CategorySlug: "gt-racing", CategoryName: "IMSA & GT3 Racing",
      Brand: "MINI GT", Scale: "1:64", PackagingType: "both",
      PriceBox: 390000, PriceCard: 470000, DiscountPercent: 0,
      Price: 390000, OldPrice: null,
      DepositAmount: 117000, DepositPercent: 30,
      ExpectedDelivery: "Tháng 11/2026 (Có thể trễ hơn dự kiến)",
      EditionNote: "Bản Giới Hạn Halloween Skeleton #77",
      PreOrderDeadline: null,
      Stock: 27, StockBox: 19, StockCard: 8,
      ImageUrl: "/api/images/31",
      CardImageUrl: "/api/images/56",
      Images: ["/api/images/31","/api/images/32","/api/images/56"],
      Description: "Phiên bản giới hạn Halloween Petit Le Mans với đồ họa bộ xương khủng long Rexy trên nền đen mờ.",
      Status: "in_stock", IsFeatured: 1, IsNew: 1,
      soldCount: 1, soldBox: 1, soldCard: 0
    },
    {
      id: 7, ProductId: 7, Sku: "MGT01052", CarNumber: "1052",
      Name: "Porsche 911 GT3 R #77 AO Racing \"Roxy\" 2024 IMSA Road America",
      Slug: "porsche-911-gt3-r-77-ao-racing-roxy-2024-imsa",
      CategoryId: 3, CategorySlug: "gt-racing", CategoryName: "IMSA & GT3 Racing",
      Brand: "MINI GT", Scale: "1:64", PackagingType: "both",
      PriceBox: 360000, PriceCard: 420000, DiscountPercent: 5,
      Price: 342000, OldPrice: 360000,
      DepositAmount: 0, DepositPercent: 0,
      ExpectedDelivery: "Tháng 9/2025",
      EditionNote: "Khủng Long Hồng Roxy #77",
      PreOrderDeadline: null,
      Stock: 11, StockBox: 6, StockCard: 5,
      ImageUrl: "/api/images/28",
      CardImageUrl: "/api/images/57",
      Images: ["/api/images/28","/api/images/29","/api/images/57"],
      Description: "Mẫu Porsche 911 GT3 R khủng long hồng Roxy #77 siêu hot của đội đua AO Racing tại giải IMSA.",
      Status: "in_stock", IsFeatured: 1, IsNew: 1,
      soldCount: 9, soldBox: 9, soldCard: 0
    },
    {
      id: 8, ProductId: 8, Sku: "MGT00713", CarNumber: "713",
      Name: "Porsche 911 GT3 R #80 AO Racing \"Rexy\" 2023 IMSA Sebring 12h",
      Slug: "porsche-911-gt3-r-80-ao-racing-rexy-2024-imsa",
      CategoryId: 3, CategorySlug: "gt-racing", CategoryName: "IMSA & GT3 Racing",
      Brand: "MINI GT", Scale: "1:64", PackagingType: "both",
      PriceBox: 2000000, PriceCard: 2300000, DiscountPercent: 0,
      Price: 2000000, OldPrice: null,
      DepositAmount: 0, DepositPercent: 0,
      ExpectedDelivery: "Tháng 3/2025",
      EditionNote: "Khủng Long Xanh Rexy #80 Best-Seller",
      PreOrderDeadline: null,
      Stock: 5, StockBox: 2, StockCard: 3,
      ImageUrl: "/api/images/30",
      CardImageUrl: "/api/images/58",
      Images: ["/api/images/30","/api/images/58"],
      Description: "Huyền thoại khủng long xanh Rexy #80 AO Racing được săn đón nhất trong giới sưu tầm MINI GT 1:64.",
      Status: "in_stock", IsFeatured: 1, IsNew: 0,
      soldCount: 6, soldBox: 6, soldCard: 0
    },
    {
      id: 10, ProductId: 10, Sku: "MGT00465", CarNumber: "465",
      Name: "LB-Super Silhouette Nissan S15 Silvia Presentation",
      Slug: "lb-super-silhouette-nissan-s15-silvia-presentation",
      CategoryId: 1, CategorySlug: "liberty-walk", CategoryName: "Liberty Walk LBWK",
      Brand: "MINI GT", Scale: "1:64", PackagingType: "both",
      PriceBox: 999999, PriceCard: 1700000, DiscountPercent: 0,
      Price: 999999, OldPrice: null,
      DepositAmount: 0, DepositPercent: 0,
      ExpectedDelivery: "Tháng 11/2024",
      EditionNote: "Liberty Walk Group 5 Silhouette",
      PreOrderDeadline: null,
      Stock: 8, StockBox: 6, StockCard: 2,
      ImageUrl: "image/Minigt_s15chop_lbwk.jpg",
      CardImageUrl: "/api/images/70",
      Images: ["image/Minigt_s15chop_lbwk.jpg","/api/images/70"],
      Description: "Biểu tượng JDM Nissan Silvia S15 độ bodykit Super Silhouette hầm hố từ nhà độ Liberty Walk Nhật Bản và Card Nhật LIMITED CỰC HIẾM.",
      Status: "in_stock", IsFeatured: 1, IsNew: 1,
      soldCount: 2, soldBox: 2, soldCard: 0
    },
    {
      id: 12, ProductId: 12, Sku: "PR640325", CarNumber: "325",
      Name: "Pop Race Top Secret GT300 Toyota Supra (A80) Silver Chrome",
      Slug: "pop-race-toyota-supra-top-secret-gt300-silver-chrome",
      CategoryId: 5, CategorySlug: "partner", CategoryName: "Pop Race & Secret Chase",
      Brand: "Pop Race", Scale: "1:64", PackagingType: "box_only",
      PriceBox: 480000, PriceCard: 480000, DiscountPercent: 0,
      Price: 480000, OldPrice: null,
      DepositAmount: 0, DepositPercent: 30,
      ExpectedDelivery: "Tháng 7/2025",
      EditionNote: "Secret Chase 1/24 • Mở Nắp Ca-pô Động Cơ 2JZ",
      PreOrderDeadline: null,
      Stock: 10, StockBox: 10, StockCard: 0,
      ImageUrl: "image/Poprace_Supra_Secret.webp",
      CardImageUrl: null,
      Images: ["image/Poprace_Supra_Secret.webp"],
      Description: "Phiên bản mạ Chrome bạc đặc biệt của Top Secret Supra GT300, mở được nắp ca-pô chiêm ngưỡng khối động cơ 2JZ.",
      Status: "in_stock", IsFeatured: 1, IsNew: 1,
      soldCount: 1, soldBox: 1, soldCard: 0
    },
    {
      id: 17, ProductId: 17, Sku: "MGT01055-JP", CarNumber: "1055",
      Name: "LB★WORKS Lamborghini Huracán GT Gravity (Card Nhật)",
      Slug: "lb-works-lamborghini-huracan-gt-gravity-blister-card",
      CategoryId: 1, CategorySlug: "liberty-walk", CategoryName: "Liberty Walk LBWK",
      Brand: "MINI GT", Scale: "1:64", PackagingType: "card_only",
      PriceBox: 410000, PriceCard: 410000, DiscountPercent: 0,
      Price: 410000, OldPrice: null,
      DepositAmount: 0, DepositPercent: 0,
      ExpectedDelivery: "Tháng 8/2025",
      EditionNote: "Vỉ Nhựa Blister Card Art Nguyên Seal",
      PreOrderDeadline: null,
      Stock: 5, StockBox: 0, StockCard: 5,
      ImageUrl: "image/minig_lambo_lbwk.webp",
      CardImageUrl: null,
      Images: ["image/minig_lambo_lbwk.webp"],
      Description: "Phiên bản đóng gói Vỉ nhựa cứng Blister Card cao cấp kèm ảnh bìa nghệ thuật Liberty Walk chống cấn góc 100%. Bản độc quyền chỉ bán ở Nhật Bản",
      Status: "in_stock", IsFeatured: 1, IsNew: 1,
      soldCount: 1, soldBox: 0, soldCard: 1
    },
    {
      id: 34, ProductId: 34, Sku: "MGT1215", CarNumber: "1215",
      Name: "BMW M4 GT3 EVO #90 FIST Team AAI 2025 China GT",
      Slug: "bmw-m4-gt3-evo-90-fist-team-aai-2025-china-gt",
      CategoryId: 3, CategorySlug: "gt-racing", CategoryName: "IMSA & GT3 Racing",
      Brand: "MINI GT", Scale: "1:64", PackagingType: "box_only",
      PriceBox: 200000, PriceCard: 200000, DiscountPercent: 5,
      Price: 190000, OldPrice: 200000,
      DepositAmount: 0, DepositPercent: 0,
      ExpectedDelivery: null,
      EditionNote: "RHD Edition",
      PreOrderDeadline: null,
      Stock: 0, StockBox: 0, StockCard: 0,
      ImageUrl: "/api/images/10",
      CardImageUrl: null,
      Images: ["/api/images/10","/api/images/16","/api/images/17","/api/images/19","/api/images/18"],
      Description: "BMW M4 GT3 EVO #90 FIST Team AAI 2025 China GT, với phối màu xanh đổi màu cực đẹp và chi tiết",
      Status: "sold_out", IsFeatured: 1, IsNew: 1,
      soldCount: 6, soldBox: 6, soldCard: 0
    },
    {
      id: 35, ProductId: 35, Sku: "PR101", CarNumber: "1201",
      Name: "POPRACE 1:64 LAMBORGHINI HURACÁN STO",
      Slug: "poprace-1-64-lamborghini-huracan-sto",
      CategoryId: 5, CategorySlug: "partner", CategoryName: "Pop Race & Secret Chase",
      Brand: "Pop Race", Scale: "1:64", PackagingType: "box_only",
      PriceBox: 380000, PriceCard: 380000, DiscountPercent: 5,
      Price: 361000, OldPrice: 380000,
      DepositAmount: 0, DepositPercent: 0,
      ExpectedDelivery: null,
      EditionNote: "Nguyên Seal Nhà Máy",
      PreOrderDeadline: null,
      Stock: 9, StockBox: 9, StockCard: 0,
      ImageUrl: "image/Poprace_Lambo_Secret.webp",
      CardImageUrl: null,
      Images: ["image/Poprace_Lambo_Secret.webp"],
      Description: "POPRACE 1:64 LAMBORGHINI HURACÁN STO BLU LAUFEY/ARANCIO XANTO PR01201",
      Status: "in_stock", IsFeatured: 1, IsNew: 1,
      soldCount: 1, soldBox: 1, soldCard: 0
    },
    {
      id: 36, ProductId: 36, Sku: "MGT1250", CarNumber: "1250",
      Name: "Toyota Supra BOMEX \" The Fast and the Furious\" Brian O'Conner",
      Slug: "toyota-supra-bomex-the-fast-and-the-furious-brian-o-conner",
      CategoryId: 7, CategorySlug: "fast-the-furious", CategoryName: "FAST & THE FURIOUS",
      Brand: "MINI GT", Scale: "1:64", PackagingType: "card_only",
      PriceBox: 1000000, PriceCard: 1000000, DiscountPercent: 0,
      Price: 1000000, OldPrice: null,
      DepositAmount: 0, DepositPercent: 0,
      ExpectedDelivery: null,
      EditionNote: "Box & Blister",
      PreOrderDeadline: null,
      Stock: 8, StockBox: 0, StockCard: 8,
      ImageUrl: "/api/images/68",
      CardImageUrl: "/api/images/68",
      Images: ["/api/images/68","/api/images/69","/api/images/11"],
      Description: "Toyota Supra BOMEX \" The Fast and the Furious\" Brian O'Conner",
      Status: "in_stock", IsFeatured: 1, IsNew: 1,
      soldCount: 0, soldBox: 0, soldCard: 0
    },
    {
      id: 37, ProductId: 37, Sku: "MG1132", CarNumber: "1132",
      Name: "Toyota Supra (A80) Top Secret GT-300 Top Secret Red Chrome",
      Slug: "toyota-supra-a80-top-secret-gt-300-top-secret-red-chrome",
      CategoryId: 6, CategorySlug: "minigt", CategoryName: "MiniGT",
      Brand: "MINI GT", Scale: "1:64", PackagingType: "both",
      PriceBox: 300000, PriceCard: 350000, DiscountPercent: 10,
      Price: 270000, OldPrice: 300000,
      DepositAmount: 0, DepositPercent: 0,
      ExpectedDelivery: null,
      EditionNote: "Box & Blister",
      PreOrderDeadline: null,
      Stock: 8, StockBox: 4, StockCard: 4,
      ImageUrl: "/api/images/12",
      CardImageUrl: "/api/images/62",
      Images: ["/api/images/12","/api/images/62"],
      Description: "Toyota Supra (A80) Top Secret GT-300 Top Secret Red Chrome",
      Status: "in_stock", IsFeatured: 1, IsNew: 1,
      soldCount: 1, soldBox: 1, soldCard: 0
    },
    {
      id: 38, ProductId: 38, Sku: "PR102", CarNumber: "102",
      Name: "Mô hình xe Nissan Skyline GT-R R32 1:64 POP RACE",
      Slug: "mo-hinh-xe-nissan-skyline-gt-r-r32-1-64-pop-race",
      CategoryId: 5, CategorySlug: "partner", CategoryName: "Pop Race & Secret Chase",
      Brand: "Pop Race", Scale: "1:64", PackagingType: "box_only",
      PriceBox: 350000, PriceCard: 350000, DiscountPercent: 10,
      Price: 315000, OldPrice: 350000,
      DepositAmount: 0, DepositPercent: 0,
      ExpectedDelivery: null,
      EditionNote: "",
      PreOrderDeadline: null,
      Stock: 10, StockBox: 10, StockCard: 0,
      ImageUrl: "/api/images/13",
      CardImageUrl: null,
      Images: ["/api/images/13"],
      Description: "Mô hình xe Nissan Skyline GT-R R32 1:64 POP RACE",
      Status: "in_stock", IsFeatured: 1, IsNew: 1,
      soldCount: 8, soldBox: 8, soldCard: 0
    },
    {
      id: 49, ProductId: 49, Sku: "MGT363", CarNumber: "363",
      Name: "Lamborghini Aventador SVJ Roadster",
      Slug: "lamborghini-aventador-svj-roadster",
      CategoryId: 6, CategorySlug: "minigt", CategoryName: "MiniGT",
      Brand: "MINI GT", Scale: "1:64", PackagingType: "both",
      PriceBox: 350000, PriceCard: 570000, DiscountPercent: 10,
      Price: 315000, OldPrice: 350000,
      DepositAmount: 0, DepositPercent: 0,
      ExpectedDelivery: null,
      EditionNote: "Box & Card",
      PreOrderDeadline: null,
      Stock: 5, StockBox: 3, StockCard: 2,
      ImageUrl: "/api/images/36",
      CardImageUrl: "/api/images/63",
      Images: ["/api/images/36","/api/images/37","/api/images/38","/api/images/63"],
      Description: "Mô hình xe ô tô Lamborghini Aventador SVJ Roadster 2019 1:64 của MiniGT là một tác phẩm nghệ thuật mini hoàn hảo dành cho những người yêu thích xe hơi và các mô hình thu nhỏ. Với tỷ lệ 1:64, mô hình này mang đến một bản sao chi tiết và chính xác của chiếc Lamborghini Aventador SVJ Roadster, nổi bật với thiết kế sắc sảo và những đặc điểm độc đáo của mẫu xe thể thao này.",
      Status: "in_stock", IsFeatured: 1, IsNew: 0,
      soldCount: 0, soldBox: 0, soldCard: 0
    },
    {
      id: 50, ProductId: 50, Sku: "MGT1060", CarNumber: "1060",
      Name: "Xe Mini GT CARD Ver MGT01060 Porsche 911 (992) GT3 RS Weissach Package Guards Red",
      Slug: "porsche-911-gt3-rs",
      CategoryId: 6, CategorySlug: "minigt", CategoryName: "MiniGT",
      Brand: "MINI GT", Scale: "1:64", PackagingType: "both",
      PriceBox: 350000, PriceCard: 400000, DiscountPercent: 0,
      Price: 350000, OldPrice: null,
      DepositAmount: 0, DepositPercent: 0,
      ExpectedDelivery: null,
      EditionNote: "Box & Blister",
      PreOrderDeadline: null,
      Stock: 6, StockBox: 4, StockCard: 2,
      ImageUrl: "/api/images/39",
      CardImageUrl: "/api/images/64",
      Images: ["/api/images/39","/api/images/40","/api/images/41","/api/images/64"],
      Description: "Xe Mini GT CARD Ver MGT01060 Porsche 911 (992) GT3 RS Weissach Package Guards Red",
      Status: "in_stock", IsFeatured: 1, IsNew: 1,
      soldCount: 0, soldBox: 0, soldCard: 0
    },
    {
      id: 51, ProductId: 51, Sku: "MGT1100", CarNumber: "1100",
      Name: "Lamborghini Countach LB-WORKS",
      Slug: "lamborghini-countach-lb-works",
      CategoryId: 1, CategorySlug: "liberty-walk", CategoryName: "Liberty Walk LBWK",
      Brand: "MINI GT", Scale: "1:64", PackagingType: "both",
      PriceBox: 250000, PriceCard: 330000, DiscountPercent: 10,
      Price: 225000, OldPrice: 250000,
      DepositAmount: 0, DepositPercent: 0,
      ExpectedDelivery: null,
      EditionNote: "Widebody Aero",
      PreOrderDeadline: null,
      Stock: 10, StockBox: 5, StockCard: 5,
      ImageUrl: "/api/images/42",
      CardImageUrl: "/api/images/65",
      Images: ["/api/images/42","/api/images/43","/api/images/44","/api/images/65"],
      Description: "Lamborghini Countach LB-WORKS RED 2024 Tokyo Auto Salon. Lamborghini Countach LB-WORKS RED 2024 Tokyo Auto Salon",
      Status: "in_stock", IsFeatured: 0, IsNew: 0,
      soldCount: 0, soldBox: 0, soldCard: 0
    },
    {
      id: 52, ProductId: 52, Sku: "MGT1185", CarNumber: "1185",
      Name: "Nissan LB-Super Silhouette S15 SILVIA #555 Team MINI GT Liberty Walk 2025 Formula Drift Halloween Special",
      Slug: "nissan-lb-super-silhouette-s15-silvia-555-team-mini-gt-liberty-walk-2025-formula-drift-halloween-special",
      CategoryId: 1, CategorySlug: "liberty-walk", CategoryName: "Liberty Walk LBWK",
      Brand: "MINI GT", Scale: "1:64", PackagingType: "both",
      PriceBox: 240000, PriceCard: 320000, DiscountPercent: 15,
      Price: 204000, OldPrice: 240000,
      DepositAmount: 0, DepositPercent: 0,
      ExpectedDelivery: null,
      EditionNote: "Box & Blister",
      PreOrderDeadline: null,
      Stock: 9, StockBox: 4, StockCard: 5,
      ImageUrl: "/api/images/45",
      CardImageUrl: "/api/images/48",
      Images: ["/api/images/45","/api/images/46","/api/images/47","/api/images/48"],
      Description: "Nissan LB-Super Silhouette S15 SILVIA #555 Team MINI GT Liberty Walk 2025 Formula Drift Halloween Special",
      Status: "in_stock", IsFeatured: 1, IsNew: 1,
      soldCount: 3, soldBox: 0, soldCard: 3
    },
    {
      id: 55, ProductId: 55, Sku: "MGT0618", CarNumber: "618",
      Name: "Nissan S15 Silvia LB-Super Silhouette #23 2022 Goodwood Festival of Speed Limited Edition",
      Slug: "nissan-s15-silvia-lb-super-silhouette-23-2022-goodwood-festival-of-speed-limited-edition",
      CategoryId: 1, CategorySlug: "liberty-walk", CategoryName: "Liberty Walk LBWK",
      Brand: "MINI GT", Scale: "1:64", PackagingType: "both",
      PriceBox: 550000, PriceCard: 788888, DiscountPercent: 10,
      Price: 495000, OldPrice: 550000,
      DepositAmount: 0, DepositPercent: 0,
      ExpectedDelivery: null,
      EditionNote: "",
      PreOrderDeadline: null,
      Stock: 20, StockBox: 10, StockCard: 10,
      ImageUrl: "/api/images/60",
      CardImageUrl: "/api/images/61",
      Images: ["/api/images/60","/api/images/61"],
      Description: "True Scale Miniatures Model Car Compatible with Nissan S15 Silvia LB-Super Silhouette #23 2022 Goodwood Festival of Speed Limited Edition 1/64 Diecast Model Car MGT00618",
      Status: "in_stock", IsFeatured: 1, IsNew: 1,
      soldCount: 0, soldBox: 0, soldCard: 0
    },
    {
      id: 56, ProductId: 56, Sku: "MGT01391", CarNumber: "01391",
      Name: "Mini GT - Toyota Vellfire 40 KUHL Metallic Pink 2025",
      Slug: "mini-gt-toyota-vellfire-40-kuhl-metallic-pink-2025",
      CategoryId: 6, CategorySlug: "minigt", CategoryName: "MiniGT",
      Brand: "MINI GT", Scale: "1:64", PackagingType: "box_only",
      PriceBox: 350000, PriceCard: 350000, DiscountPercent: 0,
      Price: 350000, OldPrice: null,
      DepositAmount: 105000, DepositPercent: 30,
      ExpectedDelivery: "Tháng 03/2027 (Có thể trễ hơn dự kiến)",
      EditionNote: "Bản Độ Thân Rộng KUHL Metallic Pink",
      PreOrderDeadline: null,
      Stock: 10, StockBox: 10, StockCard: 0,
      ImageUrl: "/api/images/71",
      CardImageUrl: null,
      Images: ["/api/images/71","/api/images/72"],
      Description: "Mô hình xe độ Toyota Vellfire 40 KUHL Metallic Pink màu hồng cánh sen chính hãng MINI GT 1:64",
      Status: "pre_order", IsFeatured: 1, IsNew: 1,
      soldCount: 0, soldBox: 0, soldCard: 0
    },
    {
      id: 57, ProductId: 57, Sku: "MGT01392", CarNumber: "1392",
      Name: "(PRE-ORDER) Mini GT 1:64 Scania 770S Hooklift Flatbed Orange",
      Slug: "pre-order-mini-gt-1-64-scania-770s-hooklift-flatbed-orange",
      CategoryId: 6, CategorySlug: "minigt", CategoryName: "MiniGT",
      Brand: "MINI GT", Scale: "1:64", PackagingType: "box_only",
      PriceBox: 2399999, PriceCard: 2399999, DiscountPercent: 0,
      Price: 2399999, OldPrice: null,
      DepositAmount: 720000, DepositPercent: 30,
      ExpectedDelivery: "Tháng 04/2027 (Có thể trễ hơn dự kiến)",
      EditionNote: "Xe Đầu Kéo Cẩu Sàn Trượt B8x4NA",
      PreOrderDeadline: null,
      Stock: 5, StockBox: 5, StockCard: 0,
      ImageUrl: "/api/images/73",
      CardImageUrl: null,
      Images: ["/api/images/73","/api/images/74","/api/images/75","/api/images/76","/api/images/77"],
      Description: "Mô hình xe tải chở hàng cẩu sàn trượt Scania 770S B8x4NA Hooklift Flatbed màu cam Orange chính hãng MINI GT 1:64",
      Status: "pre_order", IsFeatured: 1, IsNew: 1,
      soldCount: 0, soldBox: 0, soldCard: 0
    },
    {
      id: 58, ProductId: 58, Sku: "MGT01393", CarNumber: "1393",
      Name: "(Preorder) Mini GT 1:64 Lotus 78 #5 Mario Andretti 1977 US GP West Winner",
      Slug: "preorder-mini-gt-1-64-lotus-78-5-mario-andretti-1977-us-gp-west-winner",
      CategoryId: 2, CategorySlug: "f1-racing", CategoryName: "Formula 1 Racing",
      Brand: "MINI GT", Scale: "1:64", PackagingType: "box_only",
      PriceBox: 350000, PriceCard: 350000, DiscountPercent: 0,
      Price: 350000, OldPrice: null,
      DepositAmount: 105000, DepositPercent: 30,
      ExpectedDelivery: "Tháng 04/2027 (Có thể trễ hơn dự kiến)",
      EditionNote: "Huyền Thoại F1 US GP West Winner",
      PreOrderDeadline: null,
      Stock: 4, StockBox: 4, StockCard: 0,
      ImageUrl: "/api/images/78",
      CardImageUrl: null,
      Images: ["/api/images/78","/api/images/79"],
      Description: "Mô hình xe đua F1 Team Lotus 78 #5 Mario Andretti bản Winner vô địch 1977 US GP West chính hãng MINI GT 1:64",
      Status: "pre_order", IsFeatured: 0, IsNew: 0,
      soldCount: 7, soldBox: 7, soldCard: 0
    },
    {
      id: 59, ProductId: 59, Sku: "MGT01394", CarNumber: "1394",
      Name: "[Preorder] Mini GT 1:64 Lamborghini Temerario Viola Pasifae",
      Slug: "preorder-mini-gt-1-64-lamborghini-temerario-viola-pasifae",
      CategoryId: 6, CategorySlug: "minigt", CategoryName: "MiniGT",
      Brand: "MINI GT", Scale: "1:64", PackagingType: "box_only",
      PriceBox: 350000, PriceCard: 350000, DiscountPercent: 0,
      Price: 350000, OldPrice: null,
      DepositAmount: 105000, DepositPercent: 30,
      ExpectedDelivery: "Tháng 05/2027 (Có thể trễ hơn dự kiến)",
      EditionNote: "Siêu Xe Hybrid V8 Viola Pasifae",
      PreOrderDeadline: null,
      Stock: 3, StockBox: 3, StockCard: 0,
      ImageUrl: "/api/images/80",
      CardImageUrl: null,
      Images: ["/api/images/80","/api/images/81"],
      Description: "Mô hình siêu xe hybrid Lamborghini Temerario màu tím Viola Pasifae chính hãng MINI GT 1:64",
      Status: "pre_order", IsFeatured: 1, IsNew: 0,
      soldCount: 3, soldBox: 3, soldCard: 0
    },
    {
      id: 60, ProductId: 60, Sku: "MGT01395", CarNumber: "1395",
      Name: "[Preorder] Mini GT 1:64 Bugatti EB110 GT Azzurro Metallizzato Mondial de l’Automobile 1992",
      Slug: "preorder-mini-gt-1-64-bugatti-eb110-gt-azzurro-metallizzato-mondial-de-l-automobile-1992",
      CategoryId: 6, CategorySlug: "minigt", CategoryName: "MiniGT",
      Brand: "MINI GT", Scale: "1:64", PackagingType: "box_only",
      PriceBox: 320000, PriceCard: 320000, DiscountPercent: 0,
      Price: 320000, OldPrice: null,
      DepositAmount: 96000, DepositPercent: 30,
      ExpectedDelivery: "Tháng 04/2027 (Có thể trễ hơn dự kiến)",
      EditionNote: "Triển lãm Mondial de l'Automobile 1992",
      PreOrderDeadline: null,
      Stock: 6, StockBox: 6, StockCard: 0,
      ImageUrl: "/api/images/82",
      CardImageUrl: null,
      Images: ["/api/images/82","/api/images/83"],
      Description: "Mô hình siêu xe Bugatti EB110 GT màu xanh Azzurro Metallizzato triển lãm Mondial de l Automobile 1992 chính hãng MINI GT 1:64",
      Status: "pre_order", IsFeatured: 0, IsNew: 0,
      soldCount: 0, soldBox: 0, soldCard: 0
    }
  ];

// =====================================================================
// 2. BIẾN TRẠNG THÁI ỨNG DỤNG (STATE)
// =====================================================================
let allProducts = (Array.isArray(FALLBACK_PRODUCTS) && FALLBACK_PRODUCTS.length > 0)
  ? FALLBACK_PRODUCTS.map(p => (window.api && window.api.normalizeProductObject) ? window.api.normalizeProductObject(p) : p)
  : [];
let currentFilter = 'all';
let currentSort = 'default';
let currentBrandFilter = 'all';

// Cấu hình động cửa hàng (Đồng bộ trực tiếp từ SQL Server Settings table)
let storeSettings = {
  store_name: "MINI GT STORE BIÊN HÒA",
  store_hotline: "0981.903.400",
  store_email: "quocthinh.admin@minigt.vn",
  store_address: "38/2 Võ Thị Sáu, P. Quyết Thắng, TP. Biên Hòa, Đồng Nai",
  shipping_fee: 11000,
  free_shipping_threshold: 1000000,
  deposit_rate: 0.3,
  low_stock_threshold: 5,
  preorder_deadline: "Tháng 12/2026",
  bank_id: "MB",
  bank_name: "Ngân hàng Quân Đội (MB Bank)",
  bank_account_no: "87654321082007",
  bank_account_name: "DO QUOC THINH",
  announcement: "🔥 CHÀO MỪNG ĐẾN VỚI SĂN XE BIÊN HÒA - ĐẠI LÝ CHÍNH HÃNG MINI GT VIỆT NAM!"
};

const STORE_SETTINGS_CACHE_KEY = 'minigt_store_settings_cache_v1';

function hydrateStoreSettingsFromCache() {
  try {
    const raw = localStorage.getItem(STORE_SETTINGS_CACHE_KEY);
    if (!raw) return false;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object') {
      storeSettings = Object.assign(storeSettings, parsed);
      return true;
    }
  } catch (_) {}
  return false;
}

async function loadStoreSettings() {
  try {
    let res = null;
    if (typeof window !== 'undefined' && window.__earlySettingsPromise) {
      const early = window.__earlySettingsPromise;
      window.__earlySettingsPromise = null;
      res = await early.catch(() => null);
    }
    if (!res || !res.success || !res.data) {
      res = await api.get('/api/settings/public').catch(() => null);
    }
    if (!res || !res.success || !res.data) {
      res = await api.get('/api/settings');
    }
    if (res && res.success && res.data) {
      storeSettings = Object.assign(storeSettings, res.data);
      try {
        localStorage.setItem(STORE_SETTINGS_CACHE_KEY, JSON.stringify(res.data));
        document.documentElement.classList.add('has-hero-cache');
      } catch (_) {}
      applyStoreSettingsUI();
    }
  } catch (err) {
    console.warn('Sử dụng cấu hình mặc định:', err.message);
  } finally {
    document.documentElement.classList.remove('is-hero-booting');
  }
}

function applyStoreSettingsUI() {
  if (!storeSettings) return;

  try {
    // 1. Cập nhật thanh thông báo chạy đầu trang (Announcement Ticker)
    const ticker = document.querySelector('.announcement-ticker span:nth-child(2)');
    const isEn = typeof currentSiteLang !== 'undefined' && currentSiteLang === 'en';
    if (ticker && storeSettings.announcement) {
      if (isEn && I18N_TRANSLATIONS && I18N_TRANSLATIONS.en && I18N_TRANSLATIONS.en.topbar_ticker) {
        ticker.innerHTML = I18N_TRANSLATIONS.en.topbar_ticker;
      } else {
        ticker.innerHTML = `${escapeHtml(storeSettings.announcement)} | <i class="fa-regular fa-clock" style="font-size:11px; margin-left:4px;"></i> Hạn chốt cọc: <strong>${escapeHtml(storeSettings.preorder_deadline || 'Tháng 11/2026')}</strong>`;
      }
    }
  } catch (_) {}

  try {
    // 2. Cập nhật tên cửa hàng ở các vị trí hiển thị
    if (storeSettings.store_name) {
      document.querySelectorAll('.store-name-dynamic, .store-brand-text').forEach(el => {
        el.textContent = storeSettings.store_name;
      });
    }

    // 3. Cập nhật Hotline / Số điện thoại liên hệ
    if (storeSettings.store_hotline) {
      const cleanPhone = String(storeSettings.store_hotline).replace(/\D/g, '');
      document.querySelectorAll('a.hotline-link, a[href^="tel:"]').forEach(a => {
        a.href = `tel:${cleanPhone}`;
        const strong = a.querySelector('strong');
        if (strong) strong.textContent = storeSettings.store_hotline;
        else if (!a.querySelector('*')) a.textContent = storeSettings.store_hotline;
      });
    }

    // 4. Cập nhật Email liên hệ
    if (storeSettings.store_email) {
      document.querySelectorAll('a[href^="mailto:"]').forEach(a => {
        a.href = `mailto:${storeSettings.store_email}`;
        const strong = a.querySelector('strong');
        if (strong) strong.textContent = storeSettings.store_email;
        else if (!a.querySelector('*')) a.textContent = storeSettings.store_email;
      });
    }

    // 5. Cập nhật địa chỉ kho hàng
    if (storeSettings.store_address) {
      document.querySelectorAll('.store-address-dynamic').forEach(el => {
        el.textContent = storeSettings.store_address;
      });
    }

    // 6. Đồng bộ phí ship SPX Express & địa chỉ Showroom vào Checkout
    const rawFee = Number(storeSettings.shipping_fee);
    const syncedShipFee = Number.isFinite(rawFee) && rawFee >= 0 ? rawFee : 11000;
    const spxOptEl = document.getElementById('checkoutShippingOptionSpx');
    if (spxOptEl) {
      spxOptEl.textContent = syncedShipFee > 0
        ? `Giao tận nơi SPX Express (${formatVND(syncedShipFee)})`
        : 'Giao tận nơi SPX Express (Miễn phí 0đ)';
    }
    const pickupAddrHint = document.getElementById('checkoutPickupAddrHint');
    if (pickupAddrHint && storeSettings.store_address) {
      pickupAddrHint.innerHTML = `Địa chỉ: <strong>${escapeHtml(storeSettings.store_address)}</strong>`;
    }

    // 7. Cập nhật hạn chốt cọc đợt này & đồng hồ đếm ngược
    if (typeof syncNewsletterWaveBadge === 'function') {
      syncNewsletterWaveBadge();
    }
    if (storeSettings.preorder_deadline) {
      const deadlineDisplay = document.getElementById('preorderDeadlineDisplay');
      const dlStr = String(storeSettings.preorder_deadline).trim();
      const isEn = typeof currentSiteLang !== 'undefined' && currentSiteLang === 'en';
      if (deadlineDisplay) {
        if (isEn) {
          const engDl = dlStr.replace('Tháng 12/', 'Dec ').replace('Tháng 11/', 'Nov ').replace('Tháng 10/', 'Oct ').replace('Tháng ', 'Batch ');
          deadlineDisplay.textContent = `Estimated Delivery: ${engDl}`;
        } else {
          deadlineDisplay.textContent = `Dự kiến giao ${dlStr}`;
        }
      }
      if (typeof setupCountdown === 'function') {
        setupCountdown();
      }
    }
  } catch (_) {}

  // 7. Đồng bộ Chủ đề Giao diện + Trang phục Bé Bot & Menu/Bố cục CMS
  try {
    if (typeof applySeasonalTheme === 'function') {
      applySeasonalTheme(storeSettings.store_theme_config || { theme_key: 'default', enable_effects: false, theme_chatbot: true });
    }
  } catch (err) {
    console.warn('applySeasonalTheme fallback:', err.message);
  }
  try {
    if (typeof applyStoreMenuAndLayout === 'function' && storeSettings.store_menu_config) {
      applyStoreMenuAndLayout(storeSettings.store_menu_config);
    }
  } catch (err) {
    console.warn('applyStoreMenuAndLayout fallback:', err.message);
  }
  try {
    if (typeof renderDynamicHeroBanners === 'function' && storeSettings.hero_banners_config) {
      renderDynamicHeroBanners(storeSettings.hero_banners_config);
    }
  } catch (err) {
    console.warn('renderDynamicHeroBanners fallback:', err.message);
  }
}

// Khởi tạo wishlist (phân lập theo từng tài khoản hội viên; khách chưa đăng nhập mặc định rỗng)
let wishlist = [];
try {
  const _initUserRaw = localStorage.getItem('minigt_user');
  const _initTokenRaw = localStorage.getItem('minigt_token');
  const _initUserObj = _initUserRaw ? JSON.parse(_initUserRaw) : null;
  const _initUKey = (_initUserObj && _initTokenRaw) ? (_initUserObj.userId || _initUserObj.id || _initUserObj.email) : null;
  if (_initUKey) {
    const rawUserWish = localStorage.getItem('minigt_wishlist_user_' + _initUKey);
    const parsedWish = rawUserWish ? JSON.parse(rawUserWish) : [];
    if (Array.isArray(parsedWish)) wishlist = parsedWish;
  } else {
    localStorage.setItem('minigt_wishlist', '[]');
  }
} catch (_) {
  wishlist = [];
}

function isInWishlist(id) {
  return wishlist.includes(Number(id));
}

function updateWishlistBadge() {
  if (Array.isArray(allProducts) && allProducts.length > 0 && Array.isArray(wishlist) && wishlist.length > 0) {
    const validIds = new Set(allProducts.map(p => Number(p.ProductId || p.id)));
    const filtered = wishlist.filter(id => validIds.has(Number(id)));
    if (filtered.length !== wishlist.length) {
      wishlist = filtered;
      try { localStorage.setItem('minigt_wishlist', JSON.stringify(wishlist)); } catch (_) {}
      if (currentUser) {
        const uKey = currentUser.userId || currentUser.id || currentUser.email;
        if (uKey) {
          try { localStorage.setItem('minigt_wishlist_user_' + uKey, JSON.stringify(wishlist)); } catch (_) {}
        }
      }
    }
  }
  const el = document.getElementById('wishlistBadgeCount');
  if (el) el.textContent = wishlist.length;
}

function toggleWishlist(id, e) {
  if (e && e.stopPropagation) e.stopPropagation();
  const numId = Number(id);
  const idx = wishlist.indexOf(numId);
  const p = (allProducts && allProducts.length ? allProducts : FALLBACK_PRODUCTS).find(x => x.ProductId === numId || x.id === numId);
  const pName = p ? (p.Name || p.name) : 'Mô hình xe';

  if (idx > -1) {
    wishlist.splice(idx, 1);
    showToast(`Đã xóa khỏi danh sách yêu thích: ${pName}`, 'info');
  } else {
    wishlist.push(numId);
    showToast(`Đã lưu vào danh sách yêu thích: ${pName}`, 'success');
  }
  localStorage.setItem('minigt_wishlist', JSON.stringify(wishlist));
  if (currentUser) {
    const uKey = currentUser.userId || currentUser.id || currentUser.email;
    if (uKey) {
      try { localStorage.setItem('minigt_wishlist_user_' + uKey, JSON.stringify(wishlist)); } catch (_) {}
    }
  }
  updateWishlistBadge();

  // Cập nhật mượt mà trực tiếp tại nút tim trên thẻ, không re-render toàn bộ grid gây giật
  const isWish = (idx === -1);
  const btns = document.querySelectorAll(`.product-card[data-id="${numId}"] .card-wishlist-btn`);
  btns.forEach(btn => {
    btn.classList.toggle('active', isWish);
    const icon = btn.querySelector('i');
    if (icon) {
      icon.className = isWish ? 'fa-solid fa-heart' : 'fa-regular fa-heart';
    }
    btn.classList.remove('heart-pop');
    void btn.offsetWidth;
    btn.classList.add('heart-pop');
  });

  const wishModal = document.getElementById('wishlistModal');
  if (wishModal && wishModal.classList.contains('active')) {
    renderWishlistModal();
  }
  updateQuickViewWishlistBtn(numId);
  scheduleCloudAccountStateSync(260);
}

function updateQuickViewWishlistBtn(productId) {
  const btn = document.getElementById('quickViewWishlistBtn');
  if (!btn) return;
  const isWish = isInWishlist(productId);
  btn.innerHTML = `<i class="fa-${isWish ? 'solid' : 'regular'} fa-heart" style="color:${isWish ? '#dc2626' : 'inherit'};"></i>`;
  btn.title = isWish ? 'Đã lưu yêu thích (Bấm để bỏ)' : 'Lưu vào danh sách yêu thích';
}

function openWishlistModal() {
  const modal = document.getElementById('wishlistModal');
  if (!modal) return;
  modal.classList.add('active');
  if (!Array.isArray(allProducts) || allProducts.length === 0) {
    const container = document.getElementById('wishlistModalContent');
    if (container) {
      container.innerHTML = `<div style="text-align:center; padding:2.5rem 1rem; color:#64748b; font-size:13px;"><i class="fa-solid fa-spinner fa-spin" style="margin-right:6px;"></i> Đang đồng bộ danh sách yêu thích từ kho hàng...</div>`;
    }
    loadProducts().then(() => renderWishlistModal()).catch(() => renderWishlistModal());
    return;
  }
  renderWishlistModal();
}

function selectWishlistItemPack(productId, packType, event) {
  if (event && event.stopPropagation) event.stopPropagation();
  selectCardPackaging(productId, packType, event);
  renderWishlistModal();
}
window.selectWishlistItemPack = selectWishlistItemPack;

function addAllWishlistToCart(event) {
  if (event && event.stopPropagation) event.stopPropagation();
  const isEn = typeof currentSiteLang !== 'undefined' && currentSiteLang === 'en';
  if (!isCustomerAuthenticated()) {
    showToast(isEn ? 'Please sign in to add wishlist models to cart!' : 'Vui lòng đăng nhập tài khoản để thêm xe vào giỏ hàng!', 'info');
    closeModal('wishlistModal');
    openAuthModal('login');
    return;
  }
  const prods = Array.isArray(allProducts) ? allProducts : [];
  const items = wishlist.map(id => prods.find(p => Number(p.ProductId || p.id) === Number(id))).filter(Boolean);
  let addedCount = 0;
  items.forEach(p => {
    const pId = p.ProductId || p.id;
    const pricing = getProductBoxCardPricing(p);
    const st = String(p.Status || p.status || 'in_stock').toLowerCase();
    const isPre = st === 'pre_order';
    const stockVal = typeof p.Stock === 'number' ? p.Stock : (typeof p.stock === 'number' ? p.stock : 0);
    const isOut = st === 'sold_out' || st === 'out_of_stock' || (!isPre && stockVal <= 0 && !pricing.isBoxAvailable && !pricing.isCardAvailable);
    if (isOut) return;
    const chosenPack = getSelectedPackForProduct(p);
    if (addToCart(pId, 1, chosenPack) !== false) {
      addedCount++;
    }
  });
  if (addedCount > 0) {
    closeModal('wishlistModal');
    openCartDrawer();
    showToast(isEn ? `Added ${addedCount} available models to cart!` : `Đã thêm ${addedCount} mẫu xe còn hàng vào giỏ!`, 'success');
  } else {
    showToast(isEn ? 'No in-stock models available to add.' : 'Hiện không có mẫu xe nào còn hàng trong danh sách yêu thích.', 'info');
  }
}
window.addAllWishlistToCart = addAllWishlistToCart;

function renderWishlistModal() {
  const container = document.getElementById('wishlistModalContent');
  const footerEl = document.getElementById('wishlistModalFooter');
  const headerCountEl = document.getElementById('wishlistHeaderCount');
  const clearAllBtn = document.getElementById('btnClearWishlistAll');
  if (!container) return;

  const isEn = typeof currentSiteLang !== 'undefined' && currentSiteLang === 'en';
  const prods = Array.isArray(allProducts) ? allProducts : [];
  const items = wishlist.map(id => prods.find(p => Number(p.ProductId || p.id) === Number(id))).filter(Boolean);

  if (headerCountEl) {
    headerCountEl.textContent = isEn ? `${items.length} models` : `${items.length} mẫu xe`;
  }
  if (clearAllBtn) {
    clearAllBtn.style.display = items.length > 0 ? 'inline-flex' : 'none';
  }

  if (items.length === 0) {
    if (footerEl) {
      footerEl.style.display = 'none';
      footerEl.innerHTML = '';
    }
    container.innerHTML = `
      <div class="wishlist-empty-state">
        <div class="wishlist-empty-icon"><i class="fa-regular fa-heart"></i></div>
        <h4>${isEn ? 'Your Wishlist Is Empty' : 'Danh Sách Yêu Thích Đang Trống'}</h4>
        <p>${isEn ? 'Browse our official 1:64 catalog and tap the heart icon on any model to save and track Box/Card prices!' : 'Hãy khám phá bộ sưu tập 1:64 chính hãng và bấm biểu tượng trái tim trên thẻ sản phẩm để lưu mẫu xe bạn yêu thích!'}</p>
        <button type="button" class="btn btn-primary btn-sm" onclick="closeModal('wishlistModal'); scrollToSection(null, 'catalog');">
          <i class="fa-solid fa-car-side" style="margin-right:6px;"></i> ${isEn ? 'Explore Catalog Now' : 'Khám Phá Mô Hình Ngay'}
        </button>
      </div>
    `;
    return;
  }

  let availableCount = 0;
  let availableTotal = 0;

  container.innerHTML = items.map(p => {
    const pId = p.ProductId || p.id;
    const pName = p.Name || p.name || 'MINI GT 1:64';
    const pSku = p.Sku || p.sku || 'MGT';
    const pricing = getProductBoxCardPricing(p);
    const activePack = getSelectedPackForProduct(p);
    const gallery = getProductGalleryImages(p);
    const rawCardImg = p.cardImageUrl || p.CardImageUrl || '';
    const pImg = (activePack === 'card' && rawCardImg) ? resolveStorefrontImageUrl(rawCardImg) : gallery[0];

    const statusVal = String(p.Status || p.status || 'in_stock').toLowerCase();
    const isPreOrder = statusVal === 'pre_order';
    const stockCount = typeof p.Stock === 'number' ? p.Stock : (typeof p.stock === 'number' ? p.stock : 0);
    const isSoldOut = statusVal === 'sold_out' || statusVal === 'out_of_stock' || Boolean(p.isOutOfStock) || (!isPreOrder && stockCount <= 0 && !pricing.isBoxAvailable && !pricing.isCardAvailable);
    const soldCount = getProductRealSoldCount(p);

    const currentFinal = activePack === 'card' ? pricing.finalPriceCard : pricing.finalPriceBox;
    const currentOrig = activePack === 'card' ? pricing.priceCard : pricing.priceBox;
    const hasDiscount = !isSoldOut && pricing.hasDiscount && pricing.discountPercent > 0;

    if (!isSoldOut) {
      availableCount++;
      availableTotal += currentFinal;
    }

    let statusBadgeHtml = '';
    if (isSoldOut) {
      statusBadgeHtml = `<span class="wl-status-pill is-out"><i class="fa-solid fa-circle-xmark"></i> ${isEn ? 'Sold Out' : 'Hết hàng'}</span>`;
    } else if (isPreOrder) {
      const rawExp = String(p.ExpectedDelivery || p.expectedDelivery || 'T11/2026').split('(')[0].trim();
      statusBadgeHtml = `<span class="wl-status-pill is-pre"><i class="fa-regular fa-clock"></i> Pre-Order • ${escapeHtml(rawExp)}</span>`;
    } else {
      const activeStock = activePack === 'card' ? pricing.stockCard : pricing.stockBox;
      statusBadgeHtml = `<span class="wl-status-pill is-in"><i class="fa-solid fa-circle-check"></i> ${isEn ? `In Stock (${activeStock})` : `Sẵn kho (${activeStock} ${activePack === 'card' ? 'vỉ' : 'hộp'})`}</span>`;
    }

    const soldBadgeHtml = soldCount > 0
      ? `<span class="card-sold-badge has-sales"><i class="fa-solid fa-circle-check"></i> ${isEn ? `Sold ${soldCount}` : `Đã bán ${soldCount}`}</span>`
      : `<span class="card-sold-badge zero-sales">${isEn ? 'Sold 0' : 'Đã bán 0'}</span>`;

    const boxShortUnavail = pricing.packagingType === 'card_only' ? (isEn ? 'N/A' : 'Không có') : (isEn ? 'Out' : 'Hết');
    const cardShortUnavail = pricing.packagingType === 'box_only' ? (isEn ? 'N/A' : 'Không có') : (isEn ? 'Out' : 'Hết');

    const packPillsHtml = `
      <div class="wl-pack-pills">
        <button type="button" class="wl-pack-pill is-box ${activePack === 'box' && pricing.isBoxAvailable ? 'active' : ''} ${!pricing.isBoxAvailable ? 'disabled' : ''}"
          ${!pricing.isBoxAvailable ? 'disabled' : ''}
          onclick="selectWishlistItemPack(${pId}, 'box', event)">
          <i class="fa-solid fa-cube"></i> Box ${pricing.isBoxAvailable ? formatCompactPrice(pricing.finalPriceBox) : `(${boxShortUnavail})`}
        </button>
        <button type="button" class="wl-pack-pill is-card ${activePack === 'card' && pricing.isCardAvailable ? 'active' : ''} ${!pricing.isCardAvailable ? 'disabled' : ''}"
          ${!pricing.isCardAvailable ? 'disabled' : ''}
          onclick="selectWishlistItemPack(${pId}, 'card', event)">
          <i class="fa-solid fa-shield-halved"></i> Card ${pricing.isCardAvailable ? formatCompactPrice(pricing.finalPriceCard) : `(${cardShortUnavail})`}
        </button>
      </div>
    `;

    let primaryBtnHtml = '';
    if (isSoldOut) {
      primaryBtnHtml = `
        <button type="button" class="wl-btn-soldout" disabled title="${isEn ? 'Currently out of stock' : 'Sản phẩm hiện đã hết hàng'}">
          <i class="fa-solid fa-ban"></i> ${isEn ? 'Sold Out' : 'Tạm hết'}
        </button>
      `;
    } else if (isPreOrder) {
      primaryBtnHtml = `
        <button type="button" class="wl-btn-preorder" onclick="closeModal('wishlistModal'); handleCardAction(${pId}, event, '${activePack}');">
          <i class="fa-solid fa-calendar-plus"></i> ${isEn ? 'Pre-Order' : 'Đặt cọc'}
        </button>
      `;
    } else {
      primaryBtnHtml = `
        <button type="button" class="wl-btn-buy" onclick="closeModal('wishlistModal'); handleCardAction(${pId}, event, '${activePack}');">
          <i class="fa-solid fa-bag-shopping"></i> ${isEn ? 'Buy Now' : 'Mua ngay'}
        </button>
      `;
    }

    return `
      <div class="wishlist-item-card ${isSoldOut ? 'is-soldout' : ''}">
        <div class="wishlist-thumb-box" onclick="closeModal('wishlistModal'); openQuickView(${pId});" title="${isEn ? 'View model details' : 'Xem chi tiết mô hình'}">
          ${hasDiscount ? `<span class="wl-disc-tag">-${pricing.discountPercent}%</span>` : ''}
          <img src="${escapeHtml(pImg)}" alt="${escapeHtml(pName)}" onerror="this.onerror=null; this.src='image/hero-banner.jpg';">
        </div>

        <div class="wishlist-info-col">
          <div class="wishlist-meta-top">
            <span class="wl-sku-chip">#${escapeHtml(pSku)}</span>
            ${statusBadgeHtml}
            ${soldBadgeHtml}
          </div>
          <h4 class="wishlist-item-title" onclick="closeModal('wishlistModal'); openQuickView(${pId});">${escapeHtml(pName)}</h4>
          <div class="wishlist-pack-price-row">
            ${packPillsHtml}
            <div class="wl-price-display">
              ${isSoldOut
                ? `<span class="wl-price-out">${formatVND(currentFinal)}</span>`
                : `<strong class="wl-price-current">${formatVND(currentFinal)}</strong>${hasDiscount && currentOrig > currentFinal ? `<span class="wl-price-old">${formatVND(currentOrig)}</span>` : ''}`
              }
            </div>
          </div>
        </div>

        <div class="wishlist-actions-col">
          ${primaryBtnHtml}
          <div class="wishlist-sub-actions">
            <button type="button" class="wl-icon-btn" onclick="closeModal('wishlistModal'); openQuickView(${pId});" title="${isEn ? 'View details' : 'Xem chi tiết'}">
              <i class="fa-regular fa-eye"></i>
            </button>
            <button type="button" class="wl-icon-btn is-delete" onclick="toggleWishlist(${pId}, event);" title="${isEn ? 'Remove from wishlist' : 'Xóa khỏi yêu thích'}">
              <i class="fa-regular fa-trash-can"></i>
            </button>
          </div>
        </div>
      </div>
    `;
  }).join('');

  if (footerEl) {
    footerEl.style.display = 'flex';
    footerEl.innerHTML = `
      <div class="wl-footer-summary">
        <span>${isEn ? `Available: <strong>${availableCount}/${items.length}</strong> models` : `Còn hàng / Nhận cọc: <strong>${availableCount}/${items.length}</strong> mẫu`}</span>
        ${availableCount > 0 ? `<small>${isEn ? 'Est. total:' : 'Tạm tính:'} <strong>${formatVND(availableTotal)}</strong></small>` : ''}
      </div>
      <div class="wl-footer-btns">
        <button type="button" class="btn btn-sm btn-outline" onclick="closeModal('wishlistModal')">
          ${isEn ? 'Continue Browsing' : 'Đóng'}
        </button>
        ${availableCount > 0 ? `
          <button type="button" class="btn btn-sm btn-primary" onclick="addAllWishlistToCart(event)">
            <i class="fa-solid fa-cart-plus" style="margin-right:5px;"></i> ${isEn ? `Add All (${availableCount}) to Cart` : `Thêm cả ${availableCount} xe vào giỏ`}
          </button>
        ` : ''}
      </div>
    `;
  }
}

async function clearWishlist() {
  if (!wishlist.length) return;
  const { confirmed } = await showStoreConfirm({
    title: 'Xóa toàn bộ danh sách yêu thích?',
    message: `Bạn có muốn xóa tất cả <strong>${wishlist.length} mẫu xe</strong> khỏi danh sách yêu thích không?`,
    type: 'danger',
    confirmText: 'Xóa tất cả',
    cancelText: 'Giữ lại'
  });
  if (!confirmed) return;
  wishlist = [];
  localStorage.setItem('minigt_wishlist', '[]');
  if (currentUser) {
    const uKey = currentUser.userId || currentUser.id || currentUser.email;
    if (uKey) {
      try { localStorage.setItem('minigt_wishlist_user_' + uKey, '[]'); } catch (_) {}
    }
  }
  updateWishlistBadge();
  renderProductsGrid();
  renderWishlistModal();
  scheduleCloudAccountStateSync(150);
  showToast('Đã xóa tất cả mẫu xe khỏi danh sách yêu thích', 'info');
}

let currentUser = null;
try {
  // Respect "Ghi nhớ đăng nhập" unchecked from previous browser session
  if (localStorage.getItem('minigt_ephemeral_session') === '1' && !sessionStorage.getItem('minigt_session_active')) {
    localStorage.removeItem('minigt_token');
    localStorage.removeItem('minigt_user');
    localStorage.removeItem('minigt_ephemeral_session');
  }
  currentUser = JSON.parse(localStorage.getItem('minigt_user')) || null;
} catch (_) {
  currentUser = null;
}
let currentToken = localStorage.getItem('minigt_token') || null;
let pendingPostLoginCartAction = null;

// =====================================================================
// HỆ THỐNG ĐỒNG BỘ DỮ LIỆU ĐA THIẾT BỊ (LAPTOP ↔ ĐIỆN THOẠI • ZERO-LAG CLOUD SYNC)
// Đồng bộ tức thì Giỏ hàng (Box/Card), Yêu thích & Địa chỉ/Hồ sơ lên Supabase PostgreSQL
// =====================================================================
let cloudStateSyncTimer = null;
let isApplyingCloudState = false;
let lastCloudStatePullAt = 0;
let lastLocalCartEditAt = 0;
let lastCloudStateUpdatedAt = 0;
let customerNotificationsState = {
  unreadCount: 0,
  unreadOrderIds: [],
  unreadByOrderCode: {},
  notifications: [],
  lastFetchedAt: 0
};

function buildCompactCartPayload(items) {
  if (!Array.isArray(items)) return [];
  const out = [];
  items.forEach(it => {
    if (!it || typeof it !== 'object') return;
    const pid = parseInt(it.productId ?? it.id, 10);
    if (!Number.isFinite(pid) || pid <= 0) return;
    const pack = String(it.packType || 'box').toLowerCase() === 'card' ? 'card' : 'box';
    const qty = Math.min(99, Math.max(1, parseInt(it.quantity, 10) || 1));
    out.push({
      productId: pid,
      packType: pack,
      quantity: qty,
      selected: it.selected !== false,
      name: String(it.name || '').slice(0, 180),
      sku: String(it.sku || '').slice(0, 40),
      price: Number(it.price || 0),
      originalPrice: Number(it.originalPrice || it.price || 0),
      discountPercent: Number(it.discountPercent || 0),
      isPreOrder: Boolean(it.isPreOrder),
      depositPercent: Number(it.depositPercent || 0),
      depositAmount: Number(it.depositAmount || 0),
      imageUrl: String(it.imageUrl || '').slice(0, 400)
    });
  });
  return out.slice(0, 100);
}

function mergeLocalAndCloudCartsClient(cloudItems, guestItems) {
  const base = Array.isArray(cloudItems) ? cloudItems.map(it => Object.assign({}, it)) : [];
  const incoming = Array.isArray(guestItems) ? guestItems : [];
  const map = new Map();
  base.forEach(it => {
    const pid = parseInt(it.productId ?? it.id, 10);
    if (!Number.isFinite(pid) || pid <= 0) return;
    const pack = String(it.packType || 'box').toLowerCase() === 'card' ? 'card' : 'box';
    map.set(`${pid}_${pack}`, Object.assign({}, it, { productId: pid, packType: pack, selected: it.selected !== false }));
  });
  incoming.forEach(it => {
    const pid = parseInt(it.productId ?? it.id, 10);
    if (!Number.isFinite(pid) || pid <= 0) return;
    const pack = String(it.packType || 'box').toLowerCase() === 'card' ? 'card' : 'box';
    const key = `${pid}_${pack}`;
    if (map.has(key)) {
      const prev = map.get(key);
      prev.quantity = Math.min(99, Math.max(Number(prev.quantity || 1), Number(it.quantity || 1)));
      prev.selected = it.selected !== false;
    } else if (map.size < 60) {
      map.set(key, Object.assign({}, it, { productId: pid, packType: pack, selected: it.selected !== false }));
    }
  });
  return Array.from(map.values());
}

function hydrateCloudCartItems(rawItems) {
  if (!Array.isArray(rawItems)) return [];
  const hasCatalog = Array.isArray(allProducts) && allProducts.length > 0;
  const hydrated = [];

  rawItems.forEach(it => {
    if (!it || typeof it !== 'object') return;
    const pid = parseInt(it.productId ?? it.id, 10);
    if (!Number.isFinite(pid) || pid <= 0) return;
    let pack = String(it.packType || 'box').toLowerCase() === 'card' ? 'card' : 'box';
    let qty = Math.min(99, Math.max(1, parseInt(it.quantity, 10) || 1));

    if (hasCatalog) {
      const p = allProducts.find(prod => Number(prod.ProductId || prod.id) === pid);
      if (!p) return;
      const pricing = getProductBoxCardPricing(p);
      const statusLower = String(p.Status || p.status || '').toLowerCase();
      const isPre = statusLower === 'pre_order';
      if (statusLower === 'sold_out' || (!isPre && !pricing.isBoxAvailable && !pricing.isCardAvailable)) {
        return;
      }
      if (pricing.packagingType === 'box_only') pack = 'box';
      else if (pricing.packagingType === 'card_only') pack = 'card';
      else if (!isPre) {
        if (pack === 'box' && !pricing.isBoxAvailable && pricing.isCardAvailable) pack = 'card';
        else if (pack === 'card' && !pricing.isCardAvailable && pricing.isBoxAvailable) pack = 'box';
      }
      if (!isPre) {
        const maxPack = pack === 'card' ? pricing.stockCard : pricing.stockBox;
        if (maxPack > 0 && qty > maxPack) qty = maxPack;
      }
      const liveUnitPrice = pack === 'card' ? pricing.finalPriceCard : pricing.finalPriceBox;
      const liveOrigPrice = pack === 'card' ? pricing.priceCard : pricing.priceBox;
      const depPct = isPre ? Number(p.DepositPercent || p.depositPercent || 30) : 0;
      const liveDepAmt = isPre ? (Math.round((liveUnitPrice * (depPct / 100)) / 1000) * 1000) : 0;
      const rawCardImg = p.cardImageUrl || p.CardImageUrl || '';
      const liveImg = (pack === 'card' && rawCardImg)
        ? resolveStorefrontImageUrl(rawCardImg)
        : (getProductGalleryImages(p)[0] || it.imageUrl || 'image/hero-banner.jpg');

      hydrated.push({
        productId: pid,
        packType: pack,
        packagingType: pricing.packagingType,
        name: p.Name || p.name || it.name || 'MINI GT 1:64',
        sku: p.Sku || p.sku || it.sku || 'MGT',
        price: liveUnitPrice,
        originalPrice: liveOrigPrice,
        discountPercent: pricing.discountPercent,
        priceBox: pricing.priceBox,
        priceCard: pricing.priceCard,
        finalPriceBox: pricing.finalPriceBox,
        finalPriceCard: pricing.finalPriceCard,
        isPreOrder: isPre,
        depositPercent: depPct,
        depositAmount: liveDepAmt,
        imageUrl: liveImg,
        quantity: qty,
        selected: it.selected !== false
      });
    } else {
      hydrated.push({
        productId: pid,
        packType: pack,
        name: it.name || 'MINI GT 1:64',
        sku: it.sku || 'MGT',
        price: Number(it.price || 0),
        originalPrice: Number(it.originalPrice || it.price || 0),
        discountPercent: Number(it.discountPercent || 0),
        isPreOrder: Boolean(it.isPreOrder),
        depositPercent: Number(it.depositPercent || 0),
        depositAmount: Number(it.depositAmount || 0),
        imageUrl: it.imageUrl || 'image/hero-banner.jpg',
        quantity: qty,
        selected: it.selected !== false
      });
    }
  });

  return hydrated;
}

function syncWishlistHeartsInDom() {
  const wishSet = new Set((Array.isArray(wishlist) ? wishlist : []).map(id => Number(id)));
  document.querySelectorAll('.product-card[data-id]').forEach(cardEl => {
    const pid = Number(cardEl.getAttribute('data-id'));
    const btn = cardEl.querySelector('.card-wishlist-btn');
    if (!btn) return;
    const active = wishSet.has(pid);
    btn.classList.toggle('active', active);
    const icon = btn.querySelector('i');
    if (icon) {
      icon.className = active ? 'fa-solid fa-heart' : 'fa-regular fa-heart';
    }
  });
  const wishModal = document.getElementById('wishlistModal');
  if (wishModal && wishModal.classList.contains('active') && typeof renderWishlistModal === 'function') {
    renderWishlistModal();
  }
  if (typeof activeQuickViewState !== 'undefined' && activeQuickViewState && activeQuickViewState.productId) {
    updateQuickViewWishlistBtn(activeQuickViewState.productId);
  }
}

function applyCloudAccountState(payload) {
  if (!payload || typeof payload !== 'object') return;
  isApplyingCloudState = true;
  try {
    if (payload.stateUpdatedAt) {
      const parsedCloudTs = new Date(payload.stateUpdatedAt).getTime();
      if (Number.isFinite(parsedCloudTs) && parsedCloudTs > 0) {
        lastCloudStateUpdatedAt = Math.max(lastCloudStateUpdatedAt, parsedCloudTs);
      }
    }
    if (currentUser) {
      let profileChanged = false;
      ['fullName', 'phone', 'address', 'city', 'addressType', 'address_type', 'provinceCode', 'province_code', 'provinceName', 'province_name', 'districtCode', 'district_code', 'districtName', 'district_name', 'wardCode', 'ward_code', 'wardName', 'ward_name', 'streetDetail', 'street_detail', 'oldAddressNote', 'deliveryNote', 'stateUpdatedAt'].forEach(k => {
        if (payload[k] !== undefined && payload[k] !== null && payload[k] !== '') {
          if (currentUser[k] !== payload[k]) {
            currentUser[k] = payload[k];
            profileChanged = true;
          }
        }
      });
      if (payload.hasPassword !== undefined) {
        const hp = Boolean(payload.hasPassword || currentUser.hasPassword);
        if (currentUser.hasPassword !== hp) {
          currentUser.hasPassword = hp;
          profileChanged = true;
        }
      }
      if (profileChanged) {
        try {
          localStorage.setItem('minigt_user', JSON.stringify(currentUser));
          const uKey = currentUser.userId || currentUser.id || currentUser.email;
          if (uKey) localStorage.setItem('minigt_user_' + uKey, JSON.stringify(currentUser));
        } catch (_) {}
        if (typeof updateUserHeaderUI === 'function') updateUserHeaderUI();
      }
    }

    const uKey = currentUser ? (currentUser.userId || currentUser.id || currentUser.email) : null;

    if (Array.isArray(payload.cartData)) {
      const nextCart = hydrateCloudCartItems(payload.cartData);
      const prevCartSig = JSON.stringify(buildCompactCartPayload(cart));
      const nextCartSig = JSON.stringify(buildCompactCartPayload(nextCart));
      if (prevCartSig !== nextCartSig) {
        cart = nextCart;
        try {
          localStorage.setItem('minigt_cart', JSON.stringify(cart));
          if (uKey) localStorage.setItem('minigt_cart_user_' + uKey, JSON.stringify(cart));
        } catch (_) {}
        if (typeof updateCartBadge === 'function') updateCartBadge();
        if (document.getElementById('cartDrawer')?.classList.contains('active') && typeof renderCartDrawer === 'function') {
          renderCartDrawer();
        }
        if (document.getElementById('checkoutModal')?.classList.contains('active')) {
          if (typeof renderCheckoutStep1 === 'function') renderCheckoutStep1();
          if (typeof renderCheckoutStep3 === 'function') renderCheckoutStep3();
        }
      }
    }

    if (Array.isArray(payload.wishlistData)) {
      const validSet = (Array.isArray(allProducts) && allProducts.length > 0)
        ? new Set(allProducts.map(p => Number(p.ProductId || p.id)))
        : null;
      const seen = new Set();
      const nextWish = [];
      payload.wishlistData.forEach(rawId => {
        const numId = parseInt(rawId, 10);
        if (!Number.isFinite(numId) || numId <= 0 || seen.has(numId)) return;
        if (validSet && !validSet.has(numId)) return;
        seen.add(numId);
        nextWish.push(numId);
      });
      const prevWishSig = JSON.stringify(wishlist || []);
      const nextWishSig = JSON.stringify(nextWish);
      if (prevWishSig !== nextWishSig) {
        wishlist = nextWish;
        try {
          localStorage.setItem('minigt_wishlist', JSON.stringify(wishlist));
          if (uKey) localStorage.setItem('minigt_wishlist_user_' + uKey, JSON.stringify(wishlist));
        } catch (_) {}
        if (typeof updateWishlistBadge === 'function') updateWishlistBadge();
        syncWishlistHeartsInDom();
      }
    }
  } finally {
    isApplyingCloudState = false;
  }
}

async function pushAccountStateToCloudNow({ merge = false, tokenOverride = null, keepalive = false } = {}) {
  if (cloudStateSyncTimer) {
    clearTimeout(cloudStateSyncTimer);
    cloudStateSyncTimer = null;
  }
  const tok = tokenOverride || ((typeof api !== 'undefined' && api && typeof api.getToken === 'function') ? api.getToken() : currentToken);
  if (!tok) return null;

  const bodyObj = {
    merge: Boolean(merge),
    cartData: buildCompactCartPayload(cart),
    wishlistData: Array.isArray(wishlist) ? wishlist.map(id => Number(id)).filter(id => Number.isFinite(id) && id > 0) : [],
    profileMeta: currentUser ? {
      city: currentUser.city || '',
      addressType: currentUser.addressType || 'NEW',
      oldAddressNote: currentUser.oldAddressNote || '',
      deliveryNote: currentUser.deliveryNote || ''
    } : undefined
  };

  try {
    if (keepalive || tokenOverride) {
      const targetUrl = (typeof api !== 'undefined' && api && typeof api.resolveUrl === 'function')
        ? api.resolveUrl('/api/auth/sync-state')
        : '/api/auth/sync-state';
      const resp = await fetch(targetUrl, {
        method: 'PUT',
        keepalive: Boolean(keepalive),
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${tok}`
        },
        body: JSON.stringify(bodyObj)
      });
      if (!resp.ok) return null;
      const json = await resp.json().catch(() => null);
      if (json && json.success && json.data) {
        lastCloudStatePullAt = Date.now();
        lastLocalCartEditAt = 0;
        if (json.data.stateUpdatedAt) {
          const ts = new Date(json.data.stateUpdatedAt).getTime();
          if (Number.isFinite(ts) && ts > 0) lastCloudStateUpdatedAt = Math.max(lastCloudStateUpdatedAt, ts);
          if (currentUser) currentUser.stateUpdatedAt = json.data.stateUpdatedAt;
        }
        if (merge && !tokenOverride) {
          applyCloudAccountState(json.data);
        }
      }
      return json;
    }

    const res = await api.put('/api/auth/sync-state', bodyObj);
    if (res && res.success && res.data) {
      lastCloudStatePullAt = Date.now();
      lastLocalCartEditAt = 0;
      if (res.data.stateUpdatedAt) {
        const ts = new Date(res.data.stateUpdatedAt).getTime();
        if (Number.isFinite(ts) && ts > 0) lastCloudStateUpdatedAt = Math.max(lastCloudStateUpdatedAt, ts);
      }
      if (merge) {
        applyCloudAccountState(res.data);
      } else if (currentUser && res.data.stateUpdatedAt) {
        currentUser.stateUpdatedAt = res.data.stateUpdatedAt;
      }
      if (api && typeof api.emitRealtimeSync === 'function') {
        api.emitRealtimeSync('ACCOUNT_STATE_SYNCED', { stateUpdatedAt: res.data.stateUpdatedAt || new Date().toISOString() });
      }
    }
    return res;
  } catch (_) {
    return null;
  }
}

function scheduleCloudAccountStateSync(delayMs = 280) {
  if (isApplyingCloudState || !isCustomerAuthenticated()) return;
  lastLocalCartEditAt = Date.now();
  if (cloudStateSyncTimer) clearTimeout(cloudStateSyncTimer);
  cloudStateSyncTimer = setTimeout(() => {
    cloudStateSyncTimer = null;
    pushAccountStateToCloudNow({ merge: false });
  }, delayMs);
}

let lastCloudPayloadSig = '';

async function pullAccountStateFromCloud(force = false) {
  if (!isCustomerAuthenticated() || cloudStateSyncTimer) return;
  const now = Date.now();
  if (!force && (now - lastCloudStatePullAt) < 10000) return;
  lastCloudStatePullAt = now;
  try {
    const res = await api.get('/api/auth/sync-state');
    if (res && res.success && res.data && !cloudStateSyncTimer) {
      const serverTs = res.data.stateUpdatedAt ? new Date(res.data.stateUpdatedAt).getTime() : 0;
      const payloadSig = JSON.stringify({
        c: res.data.cartData || [],
        w: res.data.wishlistData || [],
        t: res.data.stateUpdatedAt || ''
      });
      if (!force && lastLocalCartEditAt > 0 && serverTs > 0 && lastLocalCartEditAt > serverTs && (Date.now() - lastLocalCartEditAt) < 15000) {
        return;
      }
      if (!force && serverTs === 0 && payloadSig === lastCloudPayloadSig) {
        return;
      }
      if (force || serverTs === 0 || serverTs > lastCloudStateUpdatedAt) {
        lastCloudPayloadSig = payloadSig;
        applyCloudAccountState(res.data);
      }
    }
  } catch (_) {}
}

window.addEventListener('pagehide', () => {
  if (cloudStateSyncTimer && isCustomerAuthenticated()) {
    pushAccountStateToCloudNow({ merge: false, keepalive: true });
  }
});
// visibilitychange sync is already handled with cooldown inside initCustomerRealtimeOrderWatcher()

function isCustomerAuthenticated() {
  const u = (typeof api !== 'undefined' && api && typeof api.getCurrentUser === 'function')
    ? api.getCurrentUser()
    : currentUser;
  const tok = (typeof api !== 'undefined' && api && typeof api.getToken === 'function')
    ? api.getToken()
    : currentToken;
  return Boolean(u && tok);
}

// Khởi tạo giỏ hàng người dùng (phân lập tuyệt đối theo từng tài khoản; khách chưa đăng nhập luôn là giỏ rỗng)
let cart = [];
if (currentUser && currentToken) {
  try {
    const _uKey = currentUser.userId || currentUser.id || currentUser.email;
    const savedUserCart = _uKey ? localStorage.getItem('minigt_cart_user_' + _uKey) : null;
    if (savedUserCart) {
      const parsed = JSON.parse(savedUserCart);
      if (Array.isArray(parsed)) cart = parsed;
    }
  } catch (_) {
    cart = [];
  }
} else {
  cart = [];
  try { localStorage.removeItem('minigt_cart'); } catch (_) {}
}

// Tự động chuẩn hóa ảnh và làm sạch cờ Pre-Order nếu cache trình duyệt còn lưu dữ liệu cũ
if (Array.isArray(cart) && cart.length > 0) {
  cart.forEach(item => {
    if (!item.imageUrl || item.imageUrl.includes('amr24.webp')) item.imageUrl = 'image/aston-amr24-alonso.png';
    else if (item.imageUrl.includes('f1.webp')) item.imageUrl = 'image/aston-amr24-stroll.png';
    else if (item.imageUrl.includes('huracan.webp')) item.imageUrl = 'image/lambo-sterrato-set.png';
    else if (item.imageUrl.includes('lambo.webp')) item.imageUrl = 'image/Minigt_Lambo_GT3.jpg';

    // Rà soát lại với FALLBACK_PRODUCTS: nếu không phải xe pre_order thì reset isPreOrder = false, depositAmount = 0
    const matchedP = FALLBACK_PRODUCTS.find(p => (p.ProductId || p.id) == item.productId);
    if (matchedP && String(matchedP.Status || matchedP.status || '').toLowerCase() !== 'pre_order') {
      item.isPreOrder = false;
      item.depositAmount = 0;
    }
  });
}

// =====================================================================
// 3. TIỆN ÍCH ĐỊNH DẠNG (FORMATTERS)
// =====================================================================
function formatVND(amount) {
  if (amount == null) return '';
  return new Intl.NumberFormat('vi-VN').format(amount) + 'đ';
}

function escapeHtml(str) {
  if (str == null) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
window.escapeHtml = escapeHtml;

function getCustomerVipInfo(totalSpent = 0) {
  const spent = Math.max(0, Number(totalSpent) || 0);
  if (spent <= 200000) {
    return {
      level: 1,
      label: 'Hạng Đồng',
      labelEn: 'Bronze Tier',
      tierName: 'Hạng Đồng (0 - 200K)',
      rangeLabel: '0đ – 200K',
      shortPerk: 'Tích điểm hội viên',
      shortPerkEn: 'Member points',
      color: '#9a3412',
      bg: '#fff7ed',
      border: '#fed7aa',
      icon: 'fa-shield',
      min: 0,
      max: 200000,
      nextTarget: 201000,
      nextLabel: 'Hạng Bạc',
      nextLabelEn: 'Silver Tier',
      progressPercent: Math.min(100, Math.round((spent / 200000) * 100))
    };
  } else if (spent <= 500000) {
    return {
      level: 2,
      label: 'Hạng Bạc',
      labelEn: 'Silver Tier',
      tierName: 'Hạng Bạc (201K - 500K)',
      rangeLabel: '201K – 500K',
      shortPerk: 'Giảm 2% đơn hàng',
      shortPerkEn: '2% off orders',
      color: '#334155',
      bg: '#f1f5f9',
      border: '#cbd5e1',
      icon: 'fa-medal',
      min: 201000,
      max: 500000,
      nextTarget: 501000,
      nextLabel: 'Hạng Vàng',
      nextLabelEn: 'Gold Tier',
      progressPercent: Math.min(100, Math.round(((spent - 200000) / 300000) * 100))
    };
  } else if (spent <= 1000000) {
    return {
      level: 3,
      label: 'Hạng Vàng',
      labelEn: 'Gold Tier',
      tierName: 'Hạng Vàng (501K - 1TR)',
      rangeLabel: '501K – 1TR',
      shortPerk: 'Giảm 4% đơn hàng',
      shortPerkEn: '4% off orders',
      color: '#b45309',
      bg: '#fef3c7',
      border: '#fde68a',
      icon: 'fa-award',
      min: 501000,
      max: 1000000,
      nextTarget: 1001000,
      nextLabel: 'VIP Bạch Kim',
      nextLabelEn: 'Platinum VIP',
      progressPercent: Math.min(100, Math.round(((spent - 500000) / 500000) * 100))
    };
  } else if (spent <= 5000000) {
    return {
      level: 4,
      label: 'VIP Bạch Kim',
      labelEn: 'Platinum VIP',
      tierName: 'VIP Bạch Kim (1TR - 5TR)',
      rangeLabel: '1TR – 5TR',
      shortPerk: 'Giảm 7% • Mở Ship COD',
      shortPerkEn: '7% off • COD unlocked',
      color: '#6d28d9',
      bg: '#f3e8ff',
      border: '#ddd6fe',
      icon: 'fa-gem',
      min: 1001000,
      max: 5000000,
      nextTarget: 5001000,
      nextLabel: 'VIP Kim Cương',
      nextLabelEn: 'Diamond VIP',
      progressPercent: Math.min(100, Math.round(((spent - 1000000) / 4000000) * 100))
    };
  } else {
    return {
      level: 5,
      label: 'VIP Kim Cương',
      labelEn: 'Diamond VIP',
      tierName: 'VIP Kim Cương (Từ 5TR)',
      rangeLabel: 'Từ 5TR',
      shortPerk: 'Giảm 10% • Mở Ship COD',
      shortPerkEn: '10% off • COD unlocked',
      color: '#dc2626',
      bg: '#fee2e2',
      border: '#fca5a5',
      icon: 'fa-crown',
      min: 5001000,
      max: 10000000,
      nextTarget: null,
      nextLabel: 'Cấp tối đa',
      nextLabelEn: 'Max Tier',
      progressPercent: 100
    };
  }
}
window.getCustomerVipInfo = getCustomerVipInfo;

function showToast(message, type = 'info', title = null) {
  const container = document.getElementById('toastContainer');
  if (!container || !message) return;

  const msgClean = String(message).trim();
  // Tránh lặp lại toast cùng nội dung đang hiển thị
  const existingMessages = Array.from(container.querySelectorAll('.toast-message')).map(el => el.textContent.trim());
  if (existingMessages.includes(msgClean)) return;

  // Giới hạn tối đa 2 toast hiển thị cùng lúc để không đè lên nhau
  while (container.children.length >= 2) {
    if (container.firstElementChild) {
      container.firstElementChild.remove();
    } else {
      break;
    }
  }

  const validTypes = ['success', 'error', 'warning', 'info'];
  const t = validTypes.includes(type) ? type : 'info';

  const toast = document.createElement('div');
  toast.className = `toast toast-${t}`;

  let iconHtml = '<i class="fa-solid fa-circle-info"></i>';
  let defaultTitle = 'Thông báo';
  if (t === 'success') {
    iconHtml = '<i class="fa-solid fa-circle-check"></i>';
    defaultTitle = 'Thành công';
  } else if (t === 'error') {
    iconHtml = '<i class="fa-solid fa-circle-exclamation"></i>';
    defaultTitle = 'Thông báo lỗi';
  } else if (t === 'warning') {
    iconHtml = '<i class="fa-solid fa-triangle-exclamation"></i>';
    defaultTitle = 'Lưu ý';
  }

  const finalTitle = title || defaultTitle;

  toast.innerHTML = `
    <div class="toast-icon-wrap">${iconHtml}</div>
    <div class="toast-body">
      <div class="toast-title">${escapeHtml(finalTitle)}</div>
      <div class="toast-message">${escapeHtml(msgClean)}</div>
    </div>
    <button type="button" class="toast-close-btn" aria-label="Đóng" onclick="const p = this.closest('.toast'); if (p) { p.classList.add('toast-hiding'); setTimeout(() => p.remove(), 260); }">
      <i class="fa-solid fa-xmark"></i>
    </button>
    <div class="toast-progress toast-progress-${t}"></div>
  `;

  container.appendChild(toast);

  setTimeout(() => {
    if (toast.parentNode) {
      toast.classList.add('toast-hiding');
      setTimeout(() => toast.remove(), 260);
    }
  }, 3500);
}

// =====================================================================
// STOREFRONT UNIFIED CONFIRMATION MODAL (MƯỢT MÀ, THAY THẾ CONFIRM MẶC ĐỊNH)
// =====================================================================
let _storeConfirmBusy = false;

function buildShippingConfirmSummaryHtml({
  fullName = '',
  phone = '',
  address = '',
  addressType = 'new',
  note = '',
  passwordChanged = false
} = {}) {
  const isOld = normalizeAddrTypeValue(addressType) === 'old';
  const badgeText = isOld ? 'Địa chỉ CŨ' : 'Địa chỉ MỚI';
  const badgeClass = isOld ? 'is-old' : 'is-new';
  return `
    <div class="store-confirm-summary-card">
      <div class="store-confirm-summary-row">
        <span class="store-confirm-summary-label">Người nhận</span>
        <span class="store-confirm-summary-val">${escapeHtml(fullName || '--')}</span>
      </div>
      <div class="store-confirm-summary-row">
        <span class="store-confirm-summary-label">Số điện thoại</span>
        <span class="store-confirm-summary-val">${escapeHtml(phone || '--')}</span>
      </div>
      <div class="store-confirm-summary-row">
        <span class="store-confirm-summary-label">Địa chỉ</span>
        <div class="store-confirm-summary-addr">
          <span class="store-confirm-summary-val">${escapeHtml(address || '--')}</span>
          <span class="checkout-addr-badge ${badgeClass}">${badgeText}</span>
        </div>
      </div>
      ${note ? `
        <div class="store-confirm-summary-row">
          <span class="store-confirm-summary-label">Ghi chú</span>
          <span class="store-confirm-summary-val">${escapeHtml(note)}</span>
        </div>
      ` : ''}
      ${passwordChanged ? `
        <div class="store-confirm-summary-row">
          <span class="store-confirm-summary-label">Mật khẩu</span>
          <span class="store-confirm-summary-val">Cập nhật mật khẩu mới</span>
        </div>
      ` : ''}
    </div>
  `;
}

function showStoreConfirm({
  title = 'Xác nhận thao tác',
  message = 'Bạn có chắc chắn muốn thực hiện thao tác này không?',
  type = 'warning', // 'danger' | 'warning' | 'primary' | 'success' | 'logout'
  mood = null,
  confirmText = 'Xác nhận',
  cancelText = 'Quay lại',
  iconHtml = null,
  extraHtml = '',
  cardClass = '',
  focusCancel = null,
  showInput = false,
  inputLabel = 'Lý do',
  inputPlaceholder = 'Nhập thông tin...',
  inputDefaultValue = '',
  inputRequired = false,
  presets = [],
  onConfirm = null
} = {}) {
  const modal = document.getElementById('storeConfirmModal');
  if (!modal) {
    const ok = window.confirm(`${title}\n\n${String(message).replace(/<[^>]+>/g, '')}`);
    if (!ok) return Promise.resolve({ confirmed: false, value: null });
    if (onConfirm) return Promise.resolve(onConfirm(inputDefaultValue || null)).then(() => ({ confirmed: true, value: inputDefaultValue || null }));
    return Promise.resolve({ confirmed: true, value: inputDefaultValue || null });
  }

  return new Promise((resolve) => {
    const cardEl = modal.querySelector('.store-confirm-card');
    const iconWrap = document.getElementById('storeConfirmIconWrap');
    const titleEl = document.getElementById('storeConfirmTitle');
    const msgEl = document.getElementById('storeConfirmMessage');
    const extraWrap = document.getElementById('storeConfirmBodyExtra');
    const inputWrap = document.getElementById('storeConfirmInputWrap');
    const inputLbl = document.getElementById('storeConfirmInputLabel');
    const chipsWrap = document.getElementById('storeConfirmReasonChips');
    const inputField = document.getElementById('storeConfirmInputField');
    const okBtn = document.getElementById('storeConfirmOkBtn');
    const cancelBtn = document.getElementById('storeConfirmCancelBtn');
    const closeBtn = document.getElementById('storeConfirmCloseBtn');

    const btnStyleMap = {
      danger: 'background:#dc2626; border-color:#dc2626; color:#fff;',
      warning: 'background:#d97706; border-color:#d97706; color:#fff;',
      primary: 'background:#e10600; border-color:#e10600; color:#fff;',
      success: 'background:#16a34a; border-color:#16a34a; color:#fff;',
      logout: 'background:#dc2626; border-color:#dc2626; color:#fff;'
    };

    if (cardEl) {
      cardEl.className = cardClass ? `modal-container store-confirm-card ${cardClass}` : 'modal-container store-confirm-card';
    }
    if (iconWrap) {
      iconWrap.className = `store-confirm-icon is-${type || 'warning'}`;
      iconWrap.innerHTML = iconHtml || getAiMascotSvg(mood || type || 'warning');
    }
    if (titleEl) titleEl.textContent = title;
    if (msgEl) msgEl.innerHTML = message;

    if (extraWrap) {
      if (extraHtml) {
        extraWrap.innerHTML = extraHtml;
        extraWrap.style.display = 'flex';
      } else {
        extraWrap.innerHTML = '';
        extraWrap.style.display = 'none';
      }
    }

    if (inputWrap && inputField) {
      if (showInput) {
        inputWrap.style.display = 'block';
        if (inputLbl) inputLbl.textContent = inputLabel || 'Lý do';
        inputField.placeholder = inputPlaceholder || '';
        inputField.value = inputDefaultValue || '';
        if (chipsWrap) {
          if (Array.isArray(presets) && presets.length > 0) {
            chipsWrap.style.display = 'flex';
            chipsWrap.innerHTML = presets.map(p => `<button type="button" class="store-confirm-chip">${escapeHtml(p)}</button>`).join('');
            chipsWrap.querySelectorAll('.store-confirm-chip').forEach(btn => {
              btn.onclick = () => {
                inputField.value = btn.textContent.trim();
                inputField.focus();
              };
            });
          } else {
            chipsWrap.style.display = 'none';
            chipsWrap.innerHTML = '';
          }
        }
        setTimeout(() => inputField.focus(), 60);
      } else {
        inputWrap.style.display = 'none';
        inputField.value = '';
        if (chipsWrap) {
          chipsWrap.style.display = 'none';
          chipsWrap.innerHTML = '';
        }
      }
    }

    if (cancelBtn) {
      cancelBtn.textContent = cancelText;
      cancelBtn.disabled = false;
    }
    if (okBtn) {
      okBtn.textContent = confirmText;
      okBtn.setAttribute('style', btnStyleMap[type] || btnStyleMap.primary);
      okBtn.disabled = false;
    }

    _storeConfirmBusy = false;

    const cleanup = () => {
      if (okBtn) okBtn.onclick = null;
      if (cancelBtn) cancelBtn.onclick = null;
      if (closeBtn) closeBtn.onclick = null;
      modal.onclick = null;
      document.removeEventListener('keydown', keyHandler);
    };

    const finish = (confirmed, value = null) => {
      if (_storeConfirmBusy) return;
      cleanup();
      modal.classList.remove('active');
      resolve({ confirmed, value });
    };

    const keyHandler = (e) => {
      if (e.key === 'Escape' && !_storeConfirmBusy) {
        finish(false, null);
      }
    };
    document.addEventListener('keydown', keyHandler);

    if (cancelBtn) cancelBtn.onclick = () => finish(false, null);
    if (closeBtn) closeBtn.onclick = () => finish(false, null);
    modal.onclick = (e) => {
      if (e.target === modal && !_storeConfirmBusy) finish(false, null);
    };

    if (okBtn) {
      okBtn.onclick = async () => {
        if (_storeConfirmBusy) return;
        const val = showInput && inputField ? inputField.value.trim() : null;
        if (showInput && inputRequired && !val) {
          showToast('Vui lòng nhập đầy đủ lý do trước khi xác nhận!', 'error');
          inputField?.focus();
          return;
        }

        if (typeof onConfirm === 'function') {
          _storeConfirmBusy = true;
          const prevHtml = okBtn.innerHTML;
          okBtn.disabled = true;
          if (cancelBtn) cancelBtn.disabled = true;
          okBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Đang xử lý...';
          try {
            await onConfirm(val);
            _storeConfirmBusy = false;
            cleanup();
            modal.classList.remove('active');
            resolve({ confirmed: true, value: val });
          } catch (err) {
            _storeConfirmBusy = false;
            okBtn.disabled = false;
            if (cancelBtn) cancelBtn.disabled = false;
            okBtn.innerHTML = prevHtml;
          }
        } else {
          finish(true, val);
        }
      };
    }

    modal.classList.add('active');
    if (!showInput) {
      const shouldFocusCancel = focusCancel === true || (focusCancel === null && (type === 'danger' || type === 'logout'));
      const targetFocus = shouldFocusCancel ? cancelBtn : okBtn;
      if (targetFocus) setTimeout(() => targetFocus.focus(), 60);
    }
  });
}
window.showStoreConfirm = showStoreConfirm;

// =====================================================================
// SLIM TOP PROGRESS BAR (STOREFRONT)
// =====================================================================
let siteProgressTimer = null;
function startSiteProgressBar() {
  const bar = document.getElementById('siteTopProgressBar');
  if (!bar) return;
  if (siteProgressTimer) clearTimeout(siteProgressTimer);
  bar.classList.remove('done');
  bar.classList.add('loading');
  bar.style.width = '28%';
  siteProgressTimer = setTimeout(() => {
    if (bar.classList.contains('loading')) {
      bar.style.width = '74%';
    }
  }, 160);
}

function finishSiteProgressBar() {
  const bar = document.getElementById('siteTopProgressBar');
  if (!bar) return;
  if (siteProgressTimer) clearTimeout(siteProgressTimer);
  bar.style.width = '100%';
  setTimeout(() => {
    bar.classList.remove('loading');
    bar.classList.add('done');
    setTimeout(() => {
      bar.classList.remove('done');
      bar.style.width = '0%';
    }, 350);
  }, 130);
}

// =====================================================================
// 3. UNIFIED SAFE FETCH (DELEGATES TO WINDOW.API)
// =====================================================================
async function safeFetch(url, options = {}) {
  const isSilent = Boolean(options && options.silent);
  if (!isSilent) startSiteProgressBar();
  try {
    const method = (options.method || 'GET').toUpperCase();
    let body = options.body;
    if (body && typeof body === 'string') {
      try { body = JSON.parse(body); } catch (_) {}
    }

    if (method === 'GET') {
      return await api.get(url);
    } else if (method === 'POST') {
      return await api.post(url, body);
    } else if (method === 'PUT') {
      return await api.put(url, body);
    } else if (method === 'PATCH') {
      return await api.patch(url, body);
    } else if (method === 'DELETE') {
      return await api.delete(url);
    }
    return await api.get(url);
  } catch (err) {
    console.warn(`[SAFE FETCH] (${url}):`, err.message || err);
    return {
      success: false,
      data: null,
      error: err.message,
      message: err.message,
      code: err.code || 'API_ERROR',
      status: err.status || 500
    };
  } finally {
    if (!isSilent) finishSiteProgressBar();
  }
}

function renderProductSkeletons(containerId, count = 6) {
  const container = document.getElementById(containerId);
  if (!container) return;
  container.innerHTML = Array(count).fill(0).map(() => `
    <div class="skeleton-card">
      <div class="skeleton-box" style="height: 190px; width: 100%;"></div>
      <div class="skeleton-box" style="height: 12px; width: 55%; margin-top: 4px;"></div>
      <div class="skeleton-box" style="height: 18px; width: 90%;"></div>
      <div class="skeleton-box" style="height: 12px; width: 40%;"></div>
      <div style="display: flex; justify-content: space-between; align-items: center; margin-top: auto; padding-top: 8px;">
        <div class="skeleton-box" style="height: 22px; width: 38%;"></div>
        <div class="skeleton-box" style="height: 32px; width: 42%; border-radius: 6px;"></div>
      </div>
    </div>
  `).join('');
}

// =====================================================================
// 4. KHỞI TẠO VÀ TẢI SẢN PHẨM (API HOẶC FALLBACK)
// =====================================================================
// Lưu trạng thái chọn Box / Card trên từng card sản phẩm (mặc định: 'box')
const selectedCardPackaging = {};

function getProductBoxCardPricing(p) {
  const norm = (window.api && typeof window.api.normalizeProductObject === 'function')
    ? window.api.normalizeProductObject(p)
    : p;

  const packagingType = String(norm.packagingType || norm.PackagingType || 'both').toLowerCase();
  const rawDisc = Number(norm.discountPercent ?? norm.DiscountPercent ?? 0);
  const pPriceLegacy = Number(norm.Price ?? norm.price ?? 350000);
  const pOldLegacy = Number(norm.OldPrice ?? norm.oldPrice ?? 0);

  let discountPercent = Math.max(0, Math.min(90, Math.round(rawDisc)));
  if (discountPercent === 0 && (norm.hasDiscount || norm.HasDiscount) && pOldLegacy > pPriceLegacy && pOldLegacy > 0) {
    discountPercent = Math.max(1, Math.round(((pOldLegacy - pPriceLegacy) / pOldLegacy) * 100));
  }

  let baseBox = Number(norm.priceBox ?? norm.PriceBox ?? 0);
  let baseCard = Number(norm.priceCard ?? norm.PriceCard ?? 0);

  if (packagingType === 'card_only') {
    if (!baseCard) baseCard = (discountPercent > 0 && pOldLegacy > pPriceLegacy ? pOldLegacy : pPriceLegacy) || 380000;
    if (!baseBox) baseBox = baseCard;
  } else if (packagingType === 'box_only') {
    if (!baseBox) baseBox = (discountPercent > 0 && pOldLegacy > pPriceLegacy ? pOldLegacy : pPriceLegacy) || 320000;
    if (!baseCard) baseCard = baseBox;
  } else {
    // 'both'
    if (!baseBox) baseBox = (discountPercent > 0 && pOldLegacy > pPriceLegacy ? pOldLegacy : pPriceLegacy) || 320000;
    if (!baseCard || baseCard <= 0) {
      baseCard = baseBox;
    }
  }

  // Trừ trực tiếp % giảm giá vào tiền
  const calcFinal = (base) => {
    if (discountPercent <= 0) return base;
    return Math.round(((base * (100 - discountPercent)) / 100) / 1000) * 1000;
  };

  const finalPriceBox = Number(norm.finalPriceBox ?? norm.FinalPriceBox ?? calcFinal(baseBox));
  const finalPriceCard = Number(norm.finalPriceCard ?? norm.FinalPriceCard ?? calcFinal(baseCard));

  // Tồn kho thực tế của từng bản Box và Card
  const totalStock = typeof norm.stock === 'number' ? norm.stock : (typeof norm.Stock === 'number' ? norm.Stock : 0);
  const rawBox = norm.stockBox ?? norm.StockBox ?? norm.stockbox;
  const rawCard = norm.stockCard ?? norm.StockCard ?? norm.stockcard;

  let stockBox = rawBox != null ? Math.max(0, Number(rawBox)) : (packagingType === 'card_only' ? 0 : Math.ceil(totalStock / 2));
  let stockCard = rawCard != null ? Math.max(0, Number(rawCard)) : (packagingType === 'box_only' ? 0 : Math.floor(totalStock / 2));

  if (packagingType === 'box_only') stockCard = 0;
  if (packagingType === 'card_only') stockBox = 0;

  const isPreOrder = String(norm.status || norm.Status || '').toLowerCase() === 'pre_order';
  const isBoxAvailable = packagingType !== 'card_only' && (isPreOrder || stockBox > 0);
  const isCardAvailable = packagingType !== 'box_only' && (isPreOrder || stockCard > 0);

  let defaultPack = 'box';
  if (!isBoxAvailable && isCardAvailable) {
    defaultPack = 'card';
  } else if (packagingType === 'card_only') {
    defaultPack = 'card';
  }

  return {
    packagingType,
    discountPercent,
    hasDiscount: discountPercent > 0,
    priceBox: baseBox,
    priceCard: baseCard,
    finalPriceBox,
    finalPriceCard,
    stockBox,
    stockCard,
    isBoxAvailable,
    isCardAvailable,
    defaultPack
  };
}

function getSelectedPackForProduct(p) {
  const pId = p.ProductId || p.id;
  const pricing = getProductBoxCardPricing(p);

  // Nếu chỉ có 1 bản khả dụng, bắt buộc chọn bản đó
  if (!pricing.isBoxAvailable && pricing.isCardAvailable) return 'card';
  if (!pricing.isCardAvailable && pricing.isBoxAvailable) return 'box';
  if (pricing.packagingType === 'box_only') return 'box';
  if (pricing.packagingType === 'card_only') return 'card';

  const userChoice = selectedCardPackaging[pId];
  if (userChoice === 'box' && !pricing.isBoxAvailable && pricing.isCardAvailable) return 'card';
  if (userChoice === 'card' && !pricing.isCardAvailable && pricing.isBoxAvailable) return 'box';

  return userChoice || pricing.defaultPack || (pricing.isBoxAvailable ? 'box' : (pricing.isCardAvailable ? 'card' : 'box'));
}

let _loadProductsInFlight = null;
let _lastProductsRenderSig = '';

function computeProductsRenderSignature(list) {
  if (!Array.isArray(list) || !list.length) return '0';
  return list.map(p => [
    p.ProductId || p.id || '',
    p.Name || p.name || '',
    p.PriceBox ?? p.priceBox ?? p.Price ?? p.price ?? '',
    p.PriceCard ?? p.priceCard ?? '',
    p.DiscountPercent ?? p.discountPercent ?? 0,
    p.StockBox ?? p.stockBox ?? p.Stock ?? p.stock ?? 0,
    p.StockCard ?? p.stockCard ?? 0,
    p.Status || p.status || '',
    p.ImageUrl || p.imageUrl || p.image || '',
    p.CardImageUrl || p.cardImageUrl || '',
    p.displayOrder ?? p.display_order ?? '',
    p.ribbonLabel || p.ribbon_label || '',
    p.ribbonColor || p.ribbon_color || '',
    p.ribbonRot ?? p.ribbon_rot ?? '',
    p.brandLogoKey || p.brand_logo_key || '',
    p.boxImgScale ?? p.box_img_scale ?? '',
    p.cardImgScale ?? p.card_img_scale ?? ''
  ].join('|')).join('~');
}

async function loadProducts() {
  if (_loadProductsInFlight) return _loadProductsInFlight;
  _loadProductsInFlight = _loadProductsImpl().finally(() => {
    _loadProductsInFlight = null;
  });
  return _loadProductsInFlight;
}

async function _loadProductsImpl() {
  const prevSig = _lastProductsRenderSig;
  if (!allProducts || allProducts.length === 0) {
    renderProductSkeletons('mainProductGrid', 8);
  }

  try {
    const json = await safeFetch('/api/products?limit=200');
    if (json && json.success && Array.isArray(json.data) && json.data.length > 0) {
      allProducts = json.data.map(p => (window.api && window.api.normalizeProductObject) ? window.api.normalizeProductObject(p) : p);
    } else if (!allProducts || allProducts.length === 0) {
      allProducts = FALLBACK_PRODUCTS.map(p => (window.api && window.api.normalizeProductObject) ? window.api.normalizeProductObject(p) : p);
    }
  } catch (err) {
    console.warn('Sử dụng dữ liệu cục bộ:', err.message);
    if (!allProducts || allProducts.length === 0) {
      allProducts = FALLBACK_PRODUCTS.map(p => (window.api && window.api.normalizeProductObject) ? window.api.normalizeProductObject(p) : p);
    }
  }

  // Tự động tiền tải toàn bộ ảnh Card & ảnh chi tiết vào RAM/Browser Cache ngay sau khi nạp sản phẩm
  if (Array.isArray(allProducts) && allProducts.length > 0) {
    preloadStorefrontImages(allProducts);
  }

  // Đồng bộ giỏ hàng 100% với sản phẩm sống (tự loại bỏ xe đã bị Admin xóa, cập nhật ngay giá/giảm giá/tồn kho vừa sửa)
  if (Array.isArray(cart) && cart.length > 0) {
    let cartModified = false;
    let structuralCartChange = false;
    const nextCart = [];
    cart.forEach(it => {
      const p = allProducts.find(prod => Number(prod.ProductId || prod.id) === Number(it.productId || it.id));
      if (!p) {
        cartModified = true;
        structuralCartChange = true;
        return; // Sản phẩm đã bị Admin xóa hoặc ẩn khỏi cửa hàng
      }
      const pricing = getProductBoxCardPricing(p);
      const statusLower = String(p.Status || p.status || '').toLowerCase();
      const isPre = statusLower === 'pre_order';
      if (statusLower === 'sold_out' || (!isPre && !pricing.isBoxAvailable && !pricing.isCardAvailable)) {
        cartModified = true;
        structuralCartChange = true;
        return;
      }

      let pack = it.packType || 'box';
      if (pricing.packagingType === 'box_only') pack = 'box';
      else if (pricing.packagingType === 'card_only') pack = 'card';
      else if (!isPre) {
        if (pack === 'box' && !pricing.isBoxAvailable && pricing.isCardAvailable) pack = 'card';
        else if (pack === 'card' && !pricing.isCardAvailable && pricing.isBoxAvailable) pack = 'box';
      }

      const liveUnitPrice = pack === 'card' ? pricing.finalPriceCard : pricing.finalPriceBox;
      const liveOrigPrice = pack === 'card' ? pricing.priceCard : pricing.priceBox;
      const depPct = isPre ? Number(p.DepositPercent || p.depositPercent || 30) : 0;
      const liveDepAmt = isPre ? (Math.round((liveUnitPrice * (depPct / 100)) / 1000) * 1000) : 0;
      const liveName = p.Name || p.name || it.name;
      const liveSku = p.Sku || p.sku || it.sku;
      const rawCardImg = p.cardImageUrl || p.CardImageUrl || '';
      const liveImg = (pack === 'card' && rawCardImg)
        ? resolveStorefrontImageUrl(rawCardImg)
        : (getProductGalleryImages(p)[0] || it.imageUrl);
      let nextQty = Math.max(1, parseInt(it.quantity, 10) || 1);
      if (!isPre) {
        const maxPack = pack === 'card' ? pricing.stockCard : pricing.stockBox;
        if (maxPack > 0 && nextQty > maxPack) nextQty = maxPack;
      }

      if (it.packType !== pack || it.quantity !== nextQty) {
        structuralCartChange = true;
      }

      if (
        it.packType !== pack ||
        it.price !== liveUnitPrice ||
        it.originalPrice !== liveOrigPrice ||
        it.discountPercent !== pricing.discountPercent ||
        it.isPreOrder !== isPre ||
        it.depositAmount !== liveDepAmt ||
        it.name !== liveName ||
        it.sku !== liveSku ||
        it.imageUrl !== liveImg ||
        it.quantity !== nextQty
      ) {
        cartModified = true;
      }

      nextCart.push(Object.assign({}, it, {
        packType: pack,
        packagingType: pricing.packagingType,
        name: liveName,
        sku: liveSku,
        price: liveUnitPrice,
        originalPrice: liveOrigPrice,
        discountPercent: pricing.discountPercent,
        priceBox: pricing.priceBox,
        priceCard: pricing.priceCard,
        finalPriceBox: pricing.finalPriceBox,
        finalPriceCard: pricing.finalPriceCard,
        isPreOrder: isPre,
        depositPercent: depPct,
        depositAmount: liveDepAmt,
        imageUrl: liveImg,
        quantity: nextQty
      }));
    });
    if (cartModified) {
      cart = nextCart;
      saveCart(!structuralCartChange);
      updateCartBadge();
      renderCartDrawer();
    }
  }

  // Đồng bộ Wishlist: loại bỏ ID xe đã bị Admin xóa
  if (Array.isArray(wishlist) && wishlist.length > 0 && allProducts.length > 0) {
    const validIds = new Set(allProducts.map(p => Number(p.ProductId || p.id)));
    const cleanedWishlist = wishlist.filter(id => validIds.has(Number(id)));
    if (cleanedWishlist.length !== wishlist.length) {
      wishlist = cleanedWishlist;
      try { localStorage.setItem('minigt_wishlist', JSON.stringify(wishlist)); } catch (_) {}
      updateWishlistBadge();
    }
  }

  const nextSig = computeProductsRenderSignature(allProducts);
  const gridEl = document.getElementById('mainProductGrid');
  const gridHasCards = Boolean(gridEl && gridEl.querySelector('.product-card'));
  const shouldRenderCatalog = !gridHasCards || !prevSig || nextSig !== prevSig;
  _lastProductsRenderSig = nextSig;

  if (shouldRenderCatalog) {
    await loadAppCategories();
    renderDynamicBrandFilter();
    renderProductsGrid();
    renderPreOrderQuickRow();
    syncStaticShowcaseProducts();
    updateFilterCounts();
    if (typeof renderDynamicHeroBanners === 'function' && storeSettings?.hero_banners_config) {
      renderDynamicHeroBanners(storeSettings.hero_banners_config);
    }
  }

  const wishModalEl = document.getElementById('wishlistModal');
  if (wishModalEl && wishModalEl.classList.contains('active')) {
    renderWishlistModal();
  }

  // Nếu modal QuickView đang mở cho 1 sản phẩm vừa bị xóa -> đóng modal ngay
  if (typeof activeQuickViewState !== 'undefined' && activeQuickViewState && activeQuickViewState.productId) {
    const qvModal = document.getElementById('quickViewModal');
    if (qvModal && qvModal.classList.contains('active')) {
      const stillExists = allProducts.find(p => Number(p.ProductId || p.id) === Number(activeQuickViewState.productId));
      if (!stillExists) {
        closeModal('quickViewModal');
      }
    }
  }

  // Đồng bộ tức thì mọi thẻ sản phẩm Mini-Card đang hiển thị bên trong khung AI Chatbox!
  if (typeof refreshRenderedChatProductCards === 'function') {
    refreshRenderedChatProductCards();
  }
}

// =====================================================================
// 4B. CHUẨN HÓA ĐA ẢNH GALLERY & DỮ LIỆU ĐÃ BÁN THỰC TẾ (REAL SOLD COUNT)
// =====================================================================
function resolveStorefrontImageUrl(rawUrl) {
  let u = String(rawUrl || '').trim();
  if (!u || u === 'null' || u === 'undefined') return 'image/hero-banner.jpg';

  const isLocal = typeof api !== 'undefined' && typeof api.isLocalEnvironment === 'function'
    ? api.isLocalEnvironment()
    : (typeof window !== 'undefined' && window.location && (
        ['localhost', '127.0.0.1', '0.0.0.0'].includes(window.location.hostname) ||
        window.location.hostname.startsWith('192.168.') ||
        window.location.protocol === 'file:'
      ));

  // 1. Nhận diện chuẩn xác mọi định dạng ảnh upload CSDL:
  // /api/images/10, api/images/10, /images/10, http://127.0.0.1:5000/api/images/10, https://projectnhom2.vercel.app/api/images/10...
  const apiMatch = u.match(/^(?:https?:\/\/[^\/]+(?::\d+)?)?\/?(?:api\/)?images\/(\d+)(?:\?.*)?$/i);
  if (apiMatch) {
    const imgId = apiMatch[1];
    // Nếu chạy trên Vercel / Production web:
    if (!isLocal) {
      return `/api/images/${imgId}`;
    }
    // Nếu đang mở trực tiếp trên chính cổng của Backend Node (5000):
    if (typeof window !== 'undefined' && window.location && String(window.location.port) === '5000') {
      return `/api/images/${imgId}`;
    }

    // Khi chạy cục bộ trên máy dev (Live Server 5500, 5501..., file:// hoặc IP LAN):
    // Live Server chỉ phục vụ file tĩnh, không có endpoint CSDL /api/images/:id -> kết nối thẳng Backend Cloud Vercel để hiển thị ảnh ngay lập tức
    const isLiveServer = typeof window !== 'undefined' && window.location && ['5500', '5501', '5502', '5503', '5504', '5505'].includes(String(window.location.port));
    if (isLiveServer || (typeof api !== 'undefined' && typeof api.isLocalServerOffline === 'function' && api.isLocalServerOffline())) {
      return `https://projectnhom2.vercel.app/api/images/${imgId}`;
    }

    const host = (typeof window !== 'undefined' && window.location && window.location.hostname && window.location.hostname !== '0.0.0.0' && window.location.protocol !== 'file:')
      ? window.location.hostname
      : '127.0.0.1';
    return `http://${host}:5000/api/images/${imgId}`;
  }

  // Nếu là URL localhost/127.0.0.1 nhưng đang chạy trên Vercel / Production -> gỡ bỏ prefix domain local
  if (u.startsWith('http://127.0.0.1:5000/') || u.startsWith('http://localhost:5000/')) {
    if (!isLocal) {
      return u.replace(/^https?:\/\/[^\/]+/, '');
    }
  }

  if (u.startsWith('/') && isLocal && typeof api !== 'undefined' && api.BASE_URL && (u.startsWith('/api/') || u.startsWith('/images/'))) {
    return api.BASE_URL.replace(/\/+$/, '') + u;
  }
  if (u.includes('amr24.webp')) return 'image/aston-amr24-alonso.png';
  if (u.includes('f1.webp')) return 'image/aston-amr24-stroll.png';
  if (u.includes('huracan.webp')) return 'image/lambo-sterrato-set.png';
  if (u.includes('lambo.webp')) return 'image/Minigt_Lambo_GT3.jpg';
  return u;
}
window.resolveStorefrontImageUrl = resolveStorefrontImageUrl;

function getProductGalleryImages(prod) {
  if (!prod) return ['image/hero-banner.jpg'];
  const rawArr = Array.isArray(prod.images)
    ? prod.images
    : (Array.isArray(prod.Images) ? prod.Images : []);

  const primaryRaw = prod.ImageUrl || prod.imageUrl || prod.image || prod.Image || '';
  const list = [];
  const addUnique = (val) => {
    const raw = typeof val === 'string'
      ? val.trim()
      : (val && typeof val === 'object' ? String(val.url || val.ImageUrl || val.imageUrl || '').trim() : '');
    if (!raw || raw === 'null' || raw === 'undefined') return;
    const resolved = resolveStorefrontImageUrl(raw);
    if (resolved && !list.includes(resolved)) {
      list.push(resolved);
    }
  };

  // Đảm bảo ảnh đầu tiên (Ảnh 1) luôn là ảnh hiển thị chính
  if (primaryRaw) addUnique(primaryRaw);
  const cardImgRaw = prod.cardImageUrl || prod.CardImageUrl || '';
  if (cardImgRaw) addUnique(cardImgRaw);
  rawArr.forEach(addUnique);

  if (list.length === 0) {
    list.push('image/hero-banner.jpg');
  }
  return list;
}
window.getProductGalleryImages = getProductGalleryImages;

// =====================================================================
// KHỚP NỐI & TÌM ẢNH THÔNG MINH (TRÁNH LỆCH ĐƯỜNG DẪN /API/IMAGES VS ABSOLUTE)
// =====================================================================
function matchStorefrontImageUrls(urlA, urlB) {
  if (!urlA || !urlB) return false;
  if (urlA === urlB) return true;

  const extractImageId = (u) => {
    const m = String(u || '').match(/(?:api\/)?images\/(\d+)/i);
    return m ? m[1] : null;
  };
  const idA = extractImageId(urlA);
  const idB = extractImageId(urlB);
  if (idA && idB && idA === idB) return true;

  const normalizePath = (u) => {
    return String(u || '').trim().replace(/^https?:\/\/[^\/]+/i, '').split('?')[0].replace(/^\/+/, '');
  };
  const pA = normalizePath(urlA);
  const pB = normalizePath(urlB);
  if (pA && pB && (pA === pB || pA.endsWith(pB) || pB.endsWith(pA))) return true;

  return false;
}
window.matchStorefrontImageUrls = matchStorefrontImageUrls;

function findImageIndexInGallery(gallery, targetUrl) {
  if (!Array.isArray(gallery) || !targetUrl) return -1;
  const resolvedTarget = resolveStorefrontImageUrl(targetUrl);
  for (let i = 0; i < gallery.length; i++) {
    if (matchStorefrontImageUrls(gallery[i], targetUrl) || matchStorefrontImageUrls(gallery[i], resolvedTarget)) {
      return i;
    }
  }
  return -1;
}
window.findImageIndexInGallery = findImageIndexInGallery;

// =====================================================================
// BỘ TIỀN TẢI HÌNH ẢNH THÔNG MINH (ON-DEMAND / SPECULATIVE PRELOADER)
// Không tải trước toàn bộ gallery của cả catalog khi mở trang để ưu tiên
// băng thông cho các ảnh đang hiển thị (lazy loading). Chỉ tải dự đoán
// khi người dùng rê chuột/chạm vào thẻ sản phẩm hoặc mở chi tiết sản phẩm.
// =====================================================================
const preloadedImageUrls = new Set();
function preloadStorefrontImages(products) {
  // Đã tắt việc tải trước hàng loạt toàn bộ catalog & gallery khi khởi tạo trang
  // để tối ưu tốc độ tải trang (LCP) và tiết kiệm băng thông.
  if (!Array.isArray(products) || typeof window === 'undefined') return;
}
window.preloadStorefrontImages = preloadStorefrontImages;

// Tải dự đoán khi rê chuột hoặc chạm nhẹ vào thẻ sản phẩm
if (typeof document !== 'undefined') {
  const handleSpeculativePreload = (e) => {
    const card = e.target.closest && e.target.closest('.product-card, .gt3-dino-card');
    if (!card) return;
    const pid = Number(card.getAttribute('data-id'));
    if (!pid || !Array.isArray(allProducts)) return;
    const prod = allProducts.find(p => Number(p.ProductId || p.id) === pid);
    if (!prod) return;
    const rawCard = prod.cardImageUrl || prod.CardImageUrl;
    if (rawCard) {
      const cUrl = resolveStorefrontImageUrl(rawCard);
      if (cUrl && !preloadedImageUrls.has(cUrl)) {
        preloadedImageUrls.add(cUrl);
        const img = new Image();
        img.src = cUrl;
      }
    }
  };
  document.addEventListener('mouseover', handleSpeculativePreload, { passive: true });
  document.addEventListener('touchstart', handleSpeculativePreload, { passive: true });
}

function getProductRealSoldCount(prod) {
  if (!prod) return 0;
  const val = prod.soldCount ?? prod.SoldCount ?? prod.soldcount ?? 0;
  const parsed = parseInt(val, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
}
window.getProductRealSoldCount = getProductRealSoldCount;

function formatCompactPrice(num) {
  const n = Number(num) || 0;
  if (n <= 0) return '0k';
  if (n >= 1000000) {
    const m = n / 1000000;
    return (m % 1 === 0 ? m : m.toFixed(1)) + 'tr';
  }
  if (n >= 1000) {
    return Math.round(n / 1000) + 'k';
  }
  return n + 'đ';
}
window.formatCompactPrice = formatCompactPrice;

function syncStaticShowcaseProducts() {
  const isEn = typeof currentSiteLang !== 'undefined' && currentSiteLang === 'en';
  const source = (allProducts && allProducts.length > 0) ? allProducts : FALLBACK_PRODUCTS;

  // 1. Đồng bộ số lượng Đã bán thực tế lên tất cả thẻ showcase trên trang chủ (LBWK, GT3 Rexy/Roxy/Ske, Secret Chase)
  document.querySelectorAll('[data-sold-product-id]').forEach(el => {
    const pid = Number(el.getAttribute('data-sold-product-id'));
    const prod = source.find(p => Number(p.ProductId || p.id) === pid);
    const sold = prod ? getProductRealSoldCount(prod) : 0;
    el.classList.toggle('zero-sales', sold === 0);
    el.innerHTML = sold > 0
      ? `<i class="fa-solid fa-circle-check"></i> ${isEn ? `Sold ${sold}` : `Đã bán ${sold}`}`
      : (isEn ? 'Sold 0' : 'Đã bán 0');
  });

  // 2. Đồng bộ hình ảnh đại diện chính (Ảnh 1) cho tất cả thẻ showcase
  document.querySelectorAll('img[data-product-img-id]').forEach(imgEl => {
    const pid = Number(imgEl.getAttribute('data-product-img-id'));
    const prod = source.find(p => Number(p.ProductId || p.id) === pid);
    if (prod) {
      const mainImg = getProductGalleryImages(prod)[0];
      if (mainImg && imgEl.getAttribute('src') !== mainImg) {
        imgEl.setAttribute('src', mainImg);
      }
    }
  });

  // 3. Đồng bộ chuyên sâu các thẻ IMSA GT3 Dino (Rexy #80, Roxy #77, Skeleton #77)
  document.querySelectorAll('.gt3-dino-card[data-id]').forEach(cardEl => {
    const pid = Number(cardEl.getAttribute('data-id'));
    const prod = source.find(p => Number(p.ProductId || p.id) === pid);
    if (!prod) return;

    const pricing = getProductBoxCardPricing(prod);
    const pName = prod.Name || prod.name || '';
    const pSku = prod.Sku || prod.sku || '';
    const pCarNum = prod.CarNumber || (pSku ? pSku.replace(/\D/g, '').replace(/^0+/, '') : '') || '64';
    const statusVal = String(prod.Status || prod.status || 'in_stock').toLowerCase();
    const isPreOrder = statusVal === 'pre_order';
    const stockCount = typeof prod.Stock === 'number' ? prod.Stock : (typeof prod.stock === 'number' ? prod.stock : 10);
    const isOutOfStock = stockCount <= 0 || statusVal === 'sold_out' || statusVal === 'out_of_stock' || Boolean(prod.isOutOfStock);

    // Tên mô hình
    const titleEl = cardEl.querySelector('h3');
    if (titleEl) titleEl.textContent = pName;

    // Tag SKU & Car #
    const skuTagEl = cardEl.querySelector('.gt3-sku-tag');
    if (skuTagEl) {
      let nick = 'IMSA GT3';
      if (pid === 8) nick = 'REXY #80';
      else if (pid === 7) nick = 'ROXY #77';
      else if (pid === 6) nick = 'SKELETON #77';
      else if (pCarNum) nick = `CAR #${pCarNum}`;
      skuTagEl.textContent = `#${pSku} • ${nick}`;
    }

    const carNumEl = cardEl.querySelector('.card-car-num');
    if (carNumEl && pCarNum) {
      carNumEl.innerHTML = `<span class="play-icon">▶</span> ${escapeHtml(String(pCarNum))}`;
    }

    // Status Pill (Giảm giá, Pre-Order, Hết hàng, Sẵn kho)
    const statusPill = cardEl.querySelector('.gt3-status-pill');
    if (statusPill) {
      statusPill.className = 'gt3-status-pill';
      if (isOutOfStock) {
        statusPill.classList.add('soldout');
        statusPill.textContent = isEn ? 'Sold Out' : 'Tạm hết hàng';
      } else if (isPreOrder) {
        statusPill.classList.add('preorder');
        const depPct = Number(prod.DepositPercent || prod.depositPercent || 30);
        const depAmt = Math.round((pricing.finalPriceBox * (depPct / 100)) / 1000) * 1000;
        statusPill.textContent = isEn ? `Pre-Order (Dep ${depPct}% • ${formatVND(depAmt)})` : `Pre-Order (Cọc ${depPct}% • ${formatVND(depAmt)})`;
      } else if (pricing.hasDiscount) {
        statusPill.classList.add('sale');
        statusPill.textContent = isEn ? `-${pricing.discountPercent}% OFF` : `Đang giảm -${pricing.discountPercent}%`;
      } else {
        statusPill.classList.add('rexy-status');
        statusPill.textContent = isEn ? 'In Stock' : 'Sẵn kho Biên Hòa';
      }
    }

    // Nút chọn Box & Card
    const boxBtn = cardEl.querySelector('.card-pack-btn.is-box, .card-pack-btn:first-child');
    const cardBtn = cardEl.querySelector('.card-pack-btn.is-card, .card-pack-btn:last-child');
    if (boxBtn) {
      const boxPriceSpan = boxBtn.querySelector('.pack-price');
      if (boxPriceSpan) boxPriceSpan.textContent = formatVND(pricing.finalPriceBox);
      boxBtn.classList.toggle('pack-unavailable', !pricing.isBoxAvailable);
      boxBtn.disabled = !pricing.isBoxAvailable;
    }
    if (cardBtn) {
      const cardPriceSpan = cardBtn.querySelector('.pack-price');
      if (cardPriceSpan) cardPriceSpan.textContent = formatVND(pricing.finalPriceCard);
      cardBtn.classList.toggle('pack-unavailable', !pricing.isCardAvailable);
      cardBtn.disabled = !pricing.isCardAvailable;
    }

    // Giá hiển thị chính
    const activePack = selectedCardPackaging[pid] || 'box';
    const chosenFinal = (activePack === 'card' && pricing.isCardAvailable) ? pricing.finalPriceCard : pricing.finalPriceBox;
    const chosenBase = (activePack === 'card' && pricing.isCardAvailable) ? pricing.priceCard : pricing.priceBox;
    const strongPrice = cardEl.querySelector('.gt3-price-group strong');
    if (strongPrice) {
      strongPrice.textContent = formatVND(chosenFinal);
      strongPrice.className = (pricing.hasDiscount && chosenBase > chosenFinal) ? 'price-sale' : '';
    }

    // Nút hành động
    const actionBtn = cardEl.querySelector('.card-btn-buy, .card-btn-preorder, .card-btn-soldout');
    if (actionBtn) {
      if (isOutOfStock) {
        actionBtn.className = 'card-btn-soldout';
        actionBtn.disabled = true;
        actionBtn.innerHTML = isEn ? 'Sold Out' : 'Hết hàng';
      } else if (isPreOrder) {
        actionBtn.className = 'card-btn-preorder';
        actionBtn.disabled = false;
        actionBtn.innerHTML = `<i class="fa-solid fa-plus"></i> <span>${isEn ? 'Pre-Order' : 'Đặt cọc'}</span>`;
      } else {
        actionBtn.className = 'card-btn-buy';
        actionBtn.disabled = false;
        actionBtn.innerHTML = `<i class="fa-solid fa-bag-shopping"></i> <span>${isEn ? 'Buy Now' : 'Mua ngay'}</span>`;
      }
    }
  });

  // 4. Đồng bộ chuyên sâu cụm Bản độ Liberty Walk (LB★WORKS)
  // 4A. Spotlight Card lớn: S15 Silvia Presentation (#10)
  document.querySelectorAll('.lbwk-hero-feature[data-showcase-product-id], .lbwk-hero-feature').forEach(heroCard => {
    const pid = Number(heroCard.getAttribute('data-showcase-product-id')) || 10;
    const prod = source.find(p => Number(p.ProductId || p.id) === pid);
    if (!prod) return;

    const pricing = getProductBoxCardPricing(prod);
    const pName = prod.Name || prod.name || '';
    const pSku = prod.Sku || prod.sku || '';

    const titleEl = heroCard.querySelector('.lbwk-feature-title');
    if (titleEl) titleEl.textContent = pName;

    const tagRed = heroCard.querySelector('.lbwk-tag-red');
    if (tagRed) tagRed.textContent = `#${pSku} • FORMULA DRIFT`;

    const chips = heroCard.querySelectorAll('.lbwk-spec-chips .lbwk-spec-chip');
    if (chips.length >= 3) {
      chips[1].innerHTML = `<i class="fa-solid fa-box"></i> Box: ${formatVND(pricing.finalPriceBox)}`;
      chips[2].innerHTML = `<i class="fa-solid fa-shield-halved"></i> Card: ${formatVND(pricing.finalPriceCard)}`;
    }

    const priceVal = heroCard.querySelector('.lbwk-price-val');
    const activePack = selectedCardPackaging[pid] || 'box';
    const chosenFinal = (activePack === 'card' && pricing.isCardAvailable) ? pricing.finalPriceCard : pricing.finalPriceBox;
    if (priceVal) {
      priceVal.textContent = formatVND(chosenFinal);
    }

    // Cập nhật giá lên bộ nút lbwk-pack-btn của S15
    const packBtns = heroCard.querySelectorAll('.lbwk-pack-btn');
    if (packBtns.length >= 2) {
      packBtns[0].innerHTML = `<i class="fa-solid fa-cube"></i> Box: <strong>${formatVND(pricing.finalPriceBox)}</strong>`;
      packBtns[1].innerHTML = `<i class="fa-solid fa-shield-halved"></i> Card: <strong>${formatVND(pricing.finalPriceCard)}</strong>`;
      packBtns[0].classList.toggle('active', activePack === 'box');
      packBtns[1].classList.toggle('active', activePack === 'card');
    }
  });

  // 4B. 3 Mini Cards bên phải (Huracán #5, Huracán Blister #17, S15 Halloween #52)
  document.querySelectorAll('.lbwk-mini-spotlight[data-showcase-product-id]').forEach(miniCard => {
    const pid = Number(miniCard.getAttribute('data-showcase-product-id'));
    const prod = source.find(p => Number(p.ProductId || p.id) === pid);
    if (!prod) return;

    const pricing = getProductBoxCardPricing(prod);
    const pName = prod.Name || prod.name || '';
    const pSku = prod.Sku || prod.sku || '';

    const titleEl = miniCard.querySelector('.lbwk-mini-title');
    if (titleEl) titleEl.textContent = pName;

    const skuEl = miniCard.querySelector('.lbwk-mini-sku');
    if (skuEl) {
      const soldPill = skuEl.querySelector('.showcase-sold-pill');
      const soldHtml = soldPill ? soldPill.outerHTML : '';
      let packDesc = '';
      if (pricing.packagingType === 'card_only') {
        packDesc = isEn ? `#${pSku} • CARD BLISTER` : `#${pSku} • BẢN VỈ BLISTER CARD`;
      } else if (pricing.packagingType === 'box_only') {
        packDesc = isEn ? `#${pSku} • SEALED BOX` : `#${pSku} • BẢN HỘP BOX SEAL`;
      } else {
        packDesc = `#${pSku} • BOX ${formatCompactPrice(pricing.finalPriceBox).toUpperCase()} / CARD ${formatCompactPrice(pricing.finalPriceCard).toUpperCase()}`;
      }
      skuEl.innerHTML = `${packDesc} ${soldHtml}`;
    }

    // Cập nhật các chip mini-pack-chip
    const miniChips = miniCard.querySelectorAll('.mini-pack-chip');
    const miniActivePack = selectedCardPackaging[pid] || (pricing.packagingType === 'card_only' ? 'card' : 'box');
    if (miniChips.length >= 2) {
      miniChips[0].innerHTML = `<i class="fa-solid fa-cube"></i> Box ${formatCompactPrice(pricing.finalPriceBox)}`;
      miniChips[1].innerHTML = `<i class="fa-solid fa-shield-halved"></i> Card ${formatCompactPrice(pricing.finalPriceCard)}`;
      miniChips[0].classList.toggle('active', miniActivePack === 'box');
      miniChips[1].classList.toggle('active', miniActivePack === 'card');
    }

    const priceEl = miniCard.querySelector('.lbwk-mini-price');
    if (priceEl) {
      const displayFinal = (pricing.packagingType === 'card_only' || miniActivePack === 'card') ? pricing.finalPriceCard : pricing.finalPriceBox;
      const displayOrig = (pricing.packagingType === 'card_only' || miniActivePack === 'card') ? pricing.priceCard : pricing.priceBox;
      if (pricing.hasDiscount && displayOrig > displayFinal) {
        priceEl.innerHTML = `<span style="font-size:11px; text-decoration:line-through; color:#94a3b8; font-weight:600; margin-right:4px;">${formatVND(displayOrig)}</span><span style="color:#e10600; font-weight:800;">${formatVND(displayFinal)}</span>`;
      } else {
        priceEl.textContent = formatVND(displayFinal);
      }
    }

    const stockCount = typeof prod.Stock === 'number' ? prod.Stock : (typeof prod.stock === 'number' ? prod.stock : 10);
    const isOutOfStock = stockCount <= 0 || String(prod.Status || prod.status || '').toLowerCase() === 'sold_out';
    const buyBtn = miniCard.querySelector('.btn-primary');
    if (buyBtn) {
      if (isOutOfStock) {
        buyBtn.disabled = true;
        buyBtn.classList.add('disabled');
        buyBtn.innerHTML = isEn ? 'Sold Out' : 'Hết hàng';
      } else {
        buyBtn.disabled = false;
        buyBtn.classList.remove('disabled');
        buyBtn.innerHTML = `<i class="fa-solid fa-cart-plus"></i> <span>${isEn ? 'Buy' : 'Mua ngay'}</span>`;
      }
    }
  });

  // 5. Đồng bộ Hero Trio Cards (Rexy, Roxy, Skeleton)
  document.querySelectorAll('.hero-trio-card').forEach(trioCard => {
    const rawId = trioCard.getAttribute('data-id');
    const m = rawId ? [null, rawId] : (trioCard.getAttribute('onclick') || '').match(/openQuickView\((\d+)\)/);
    if (!m) return;
    const pid = Number(m[1]);
    const prod = source.find(p => Number(p.ProductId || p.id) === pid);
    if (!prod) return;

    const pricing = getProductBoxCardPricing(prod);
    const mainImg = getProductGalleryImages(prod)[0];
    const imgEl = trioCard.querySelector('img');
    if (imgEl && mainImg) imgEl.src = mainImg;

    const titleEl = trioCard.querySelector('.trio-title');
    if (titleEl) {
      if (pid === 8) titleEl.textContent = 'Porsche GT3 R Rexy';
      else if (pid === 7) titleEl.textContent = 'Porsche GT3 R Roxy';
      else if (pid === 6) titleEl.textContent = 'GT3 R Skeleton';
      else {
        const full = prod.Name || prod.name || '';
        titleEl.textContent = full.length > 20 ? full.slice(0, 18) + '...' : full;
      }
      titleEl.title = prod.Name || prod.name || '';
    }

    const priceBoxEl = trioCard.querySelector('.trio-price');
    if (priceBoxEl) {
      priceBoxEl.textContent = `Box ${formatVND(pricing.finalPriceBox)}${pricing.hasDiscount ? ` (-${pricing.discountPercent}%)` : ''}`;
      priceBoxEl.classList.toggle('highlight', pricing.hasDiscount);
    }
    const priceCardEl = trioCard.querySelector('.trio-price-card');
    if (priceCardEl) {
      priceCardEl.textContent = `Card ${formatVND(pricing.finalPriceCard)}`;
    }
  });

  // 6. Đồng bộ Tooltips trên Hero Hotspots & Hero Slides (100% khớp sản phẩm thực trong DB)
  document.querySelectorAll('.hero-hotspot').forEach((btn, idx) => {
    const m = (btn.getAttribute('onclick') || '').match(/openQuickView\((\d+)\)/);
    let pid = m ? Number(m[1]) : 0;
    const btnSku = (btn.dataset && btn.dataset.sku) ? String(btn.dataset.sku).toUpperCase().trim() : '';

    let prod = null;
    if (btnSku) {
      prod = source.find(p => String(p.Sku || p.sku || '').toUpperCase().trim() === btnSku);
    }
    if (!prod && pid) {
      prod = source.find(p => Number(p.ProductId || p.id) === pid);
    }

    if (prod) {
      const realId = Number(prod.ProductId || prod.id);
      btn.setAttribute('onclick', `openQuickView(${realId})`);
    } else {
      return; // Giữ nguyên cấu hình nút gốc, tuyệt đối không gán xe ngẫu nhiên đè lên
    }
    const pricing = getProductBoxCardPricing(prod);
    const pSku = prod.Sku || prod.sku || 'MGT';
    const pBrand = (prod.Brand || prod.brand || 'MINI GT').toUpperCase();
    const st = String(prod.Status || prod.status || 'in_stock').toLowerCase();
    const isPre = st === 'pre_order';
    const stockVal = typeof prod.Stock === 'number' ? prod.Stock : (typeof prod.stock === 'number' ? prod.stock : 0);
    const isOut = st === 'sold_out' || st === 'out_of_stock' || (!isPre && stockVal <= 0 && !pricing.isBoxAvailable && !pricing.isCardAvailable);

    const tagSpan = btn.querySelector('.hs-tag');
    if (tagSpan) tagSpan.textContent = `#${pSku} • ${pBrand}`;
    const titleSpan = btn.querySelector('.hs-title');
    if (titleSpan) titleSpan.textContent = prod.Name || prod.name || '';
    const priceSpan = btn.querySelector('.hs-price > span:first-child');
    const displayPrice = pricing.packagingType === 'card_only' ? pricing.finalPriceCard : pricing.finalPriceBox;
    if (priceSpan) priceSpan.textContent = formatVND(displayPrice);
    const ctaSpan = btn.querySelector('.hs-cta');
    if (ctaSpan) {
      ctaSpan.textContent = isOut
        ? (isEn ? 'Sold Out' : 'Hết hàng')
        : (isPre ? (isEn ? 'Pre-Order ➔' : 'Đặt cọc ➔') : (isEn ? 'In Stock ➔' : 'Sẵn kho ➔'));
    }
  });

  // Hero Slides (skip overwriting when dynamic hero_banners_config is active)
  if (!lastHeroBannerRenderSig) {
  const slide2 = document.querySelector('.hero-slide[data-slide-index="1"]');
  if (slide2) {
    const prod10 = source.find(p => Number(p.ProductId || p.id) === 10);
    if (prod10) {
      const pr10 = getProductBoxCardPricing(prod10);
      const pills = slide2.querySelectorAll('.hero-pack-preview-pills .hero-pack-pill');
      if (pills.length >= 2) {
        pills[0].innerHTML = `<i class="fa-solid fa-box"></i> ${isEn ? 'Box:' : 'Bản Box:'} <strong>${formatVND(pr10.finalPriceBox)}</strong>`;
        pills[1].innerHTML = `<i class="fa-solid fa-shield-halved"></i> ${isEn ? 'Card:' : 'Bản Card:'} <strong>${formatVND(pr10.finalPriceCard)}</strong>`;
      }
    }
  }
  const slide3 = document.querySelector('.hero-slide[data-slide-index="2"]');
  if (slide3) {
    const prod4 = source.find(p => Number(p.ProductId || p.id) === 4);
    if (prod4) {
      const pr4 = getProductBoxCardPricing(prod4);
      const pills = slide3.querySelectorAll('.hero-pack-preview-pills .hero-pack-pill');
      if (pills.length >= 2) {
        pills[0].innerHTML = `<i class="fa-solid fa-box"></i> ${isEn ? 'Box:' : 'Bản Box:'} <strong>${formatVND(pr4.finalPriceBox)}</strong>${pr4.hasDiscount ? ` (-${pr4.discountPercent}%)` : ''}`;
        pills[1].innerHTML = `<i class="fa-solid fa-shield-halved"></i> ${isEn ? 'Card:' : 'Bản Card:'} <strong>${formatVND(pr4.finalPriceCard)}</strong>${pr4.hasDiscount ? ` (-${pr4.discountPercent}%)` : ''}`;
      }
    }
  }
  }

  // 7. Đồng bộ Secret Chase Showcase Box (#12)
  const chaseBox = document.querySelector('.chase-showcase-box');
  if (chaseBox) {
    const prod12 = source.find(p => Number(p.ProductId || p.id) === 12);
    if (prod12) {
      const mainImg = getProductGalleryImages(prod12)[0];
      const imgEl = chaseBox.querySelector('.chase-car-img');
      if (imgEl && mainImg) imgEl.src = mainImg;
      const nameEl = chaseBox.querySelector('.chase-car-name');
      if (nameEl) nameEl.textContent = prod12.Name || prod12.name;
      const skuEl = chaseBox.querySelector('.chase-car-sku');
      if (skuEl) skuEl.textContent = prod12.Sku || prod12.sku;
    }
  }

  // 8. Đồng bộ trực tiếp bảng Lịch Cọc & Hàng Mới Cập Kho (#liveWaveTimelineList) từ CSDL thực tế
  const waveListEl = document.getElementById('liveWaveTimelineList');
  if (waveListEl && Array.isArray(allProducts) && allProducts.length > 0) {
    const preOrderModels = allProducts.filter(p => String(p.Status || p.status || '').toLowerCase() === 'pre_order');
    const inStockModels = allProducts
      .filter(p => {
        const st = String(p.Status || p.status || 'in_stock').toLowerCase();
        const stk = typeof p.Stock === 'number' ? p.Stock : (typeof p.stock === 'number' ? p.stock : 0);
        return st === 'in_stock' && stk > 0;
      })
      .sort((a, b) => Number(b.ProductId || b.id) - Number(a.ProductId || a.id));

    const waveRows = [];
    preOrderModels.slice(0, 2).forEach(p => {
      const pId = p.ProductId || p.id;
      const pSku = p.Sku || p.sku || 'MGT';
      const rawName = String(p.Name || p.name || '');
      const shortName = rawName.length > 34 ? rawName.slice(0, 32) + '…' : rawName;
      const stk = typeof p.Stock === 'number' ? p.Stock : (typeof p.stock === 'number' ? p.stock : 0);
      const rawEta = String(p.ExpectedDelivery || p.expectedDelivery || 'Tháng 11/2026').split('(')[0].trim();
      const isLow = stk > 0 && stk <= 5;
      waveRows.push(`
        <div class="wave-item-row" style="cursor:pointer;" onclick="openQuickView(${pId})" title="${escapeHtml(rawName)}">
          <div style="min-width:0; padding-right:8px;">
            <strong style="color:var(--text-primary); display:block; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">#${escapeHtml(pSku)}: ${escapeHtml(shortName)}</strong>
            <span style="color:var(--text-muted); font-size:11px;">${isEn ? `ETA: ${escapeHtml(rawEta)} • ${stk} slots left` : `Dự kiến về: ${escapeHtml(rawEta)} • Còn ${stk} suất cọc`}</span>
          </div>
          <span style="background:${isLow ? '#fee2e2' : '#fef3c7'}; color:${isLow ? '#dc2626' : '#b45309'}; font-weight:800; font-size:10.5px; padding:3px 8px; border-radius:99px; white-space:nowrap; flex-shrink:0;">
            ${isLow ? (isEn ? 'Low Slots' : 'Sắp hết suất') : (isEn ? 'Pre-Order Open' : 'Đang nhận cọc')}
          </span>
        </div>
      `);
    });

    const remainSlots = Math.max(0, 3 - waveRows.length);
    inStockModels.slice(0, remainSlots).forEach(p => {
      const pId = p.ProductId || p.id;
      const pSku = p.Sku || p.sku || 'MGT';
      const rawName = String(p.Name || p.name || '');
      const shortName = rawName.length > 34 ? rawName.slice(0, 32) + '…' : rawName;
      const pricing = getProductBoxCardPricing(p);
      const stk = typeof p.Stock === 'number' ? p.Stock : (typeof p.stock === 'number' ? p.stock : 0);
      const packInfo = pricing.packagingType === 'box_only'
        ? `Box: ${pricing.stockBox}`
        : (pricing.packagingType === 'card_only' ? `Card: ${pricing.stockCard}` : `Box: ${pricing.stockBox} • Card: ${pricing.stockCard}`);
      waveRows.push(`
        <div class="wave-item-row" style="cursor:pointer;" onclick="openQuickView(${pId})" title="${escapeHtml(rawName)}">
          <div style="min-width:0; padding-right:8px;">
            <strong style="color:var(--text-primary); display:block; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">#${escapeHtml(pSku)}: ${escapeHtml(shortName)}</strong>
            <span style="color:var(--text-muted); font-size:11px;">${isEn ? `Bien Hoa Stock: ${stk} pcs (${packInfo})` : `Sẵn kho Biên Hòa: ${stk} xe (${packInfo})`}</span>
          </div>
          <span style="background:#dcfce7; color:#15803d; font-weight:800; font-size:10.5px; padding:3px 8px; border-radius:99px; white-space:nowrap; flex-shrink:0;">
            ${isEn ? 'In Stock' : 'Đã cập kho'}
          </span>
        </div>
      `);
    });

    if (waveRows.length > 0) {
      waveListEl.innerHTML = waveRows.join('');
    }
  }

  // 9. Đồng bộ thẻ xe trong Mega Menu Pre-Order (#navMegaPreOrderGrid) từ đúng danh sách xe Pre-Order
  const preOrderGrid = document.getElementById('navMegaPreOrderGrid');
  if (preOrderGrid) {
    const preOrderList = source.filter(p => String(p.Status || p.status || '').toLowerCase() === 'pre_order');
    if (preOrderList.length > 0) {
      // Ưu tiên hiển thị 3 mẫu xe pre-order đắt giá và tiêu biểu nhất: Scania 770S (#57), Lotus 78 (#58), Temerario (#59)
      const preferredPreOrderIds = [57, 58, 59, 56, 60];
      const sortedPre = [...preOrderList].sort((a, b) => {
        const idxA = preferredPreOrderIds.indexOf(Number(a.ProductId || a.id));
        const idxB = preferredPreOrderIds.indexOf(Number(b.ProductId || b.id));
        return (idxA !== -1 ? idxA : 99) - (idxB !== -1 ? idxB : 99);
      });
      const topPre = sortedPre.slice(0, 3);

      preOrderGrid.innerHTML = topPre.map(p => {
        const pid = p.ProductId || p.id;
        const pSku = p.Sku || p.sku || 'MGT';
        const pName = p.Name || p.name || '';
        const pricing = getProductBoxCardPricing(p);
        const img = getProductGalleryImages(p)[0] || p.ImageUrl || p.imageUrl || 'image/placeholder-car.svg';
        const depPct = Number(p.DepositPercent || p.depositPercent || 30);
        const depAmt = Number(p.DepositAmount || p.depositAmount || Math.round((pricing.finalPriceBox * (depPct / 100)) / 1000) * 1000);

        let badgeText = 'PRE-ORDER';
        let badgeBg = '#ea580c';
        let shortTitle = pName;
        let shortSub = p.EditionNote || p.editionNote || 'Mở đặt cọc 2026';

        if (pid === 57 || pSku.includes('1392') || pName.toLowerCase().includes('scania')) {
          badgeText = 'XE TẢI HOOKLIFT';
          badgeBg = '#ea580c';
          shortTitle = 'Scania 770S Orange';
          shortSub = 'Xe Đầu Kéo Cẩu Sàn Trượt';
        } else if (pid === 58 || pSku.includes('1393') || pName.toLowerCase().includes('lotus')) {
          badgeText = 'F1 CLASSIC 1977';
          badgeBg = '#0284c7';
          shortTitle = 'Lotus 78 #5 Mario Andretti';
          shortSub = 'F1 US GP West Winner 1977';
        } else if (pid === 59 || pSku.includes('1394') || pName.toLowerCase().includes('temerario')) {
          badgeText = 'HYBRID V8 2025';
          badgeBg = '#7c3aed';
          shortTitle = 'Lamborghini Temerario';
          shortSub = 'Siêu Xe Hybrid Viola Pasifae';
        } else if (pid === 56 || pSku.includes('1391') || pName.toLowerCase().includes('vellfire')) {
          badgeText = 'KUHL METALLIC';
          badgeBg = '#db2777';
          shortTitle = 'Vellfire 40 KUHL Pink';
          shortSub = 'Bản Độ Thân Rộng KUHL';
        } else if (pid === 60 || pSku.includes('1395') || pName.toLowerCase().includes('bugatti')) {
          badgeText = 'PARIS 1992';
          badgeBg = '#2563eb';
          shortTitle = 'Bugatti EB110 GT';
          shortSub = 'Mondial de l\'Automobile';
        }

        return `
          <div class="nav-mega-card" onclick="openQuickView(${pid})">
            <div class="nav-card-badge" style="background:${badgeBg}; color:#fff;">${badgeText}</div>
            <img src="${escapeHtml(img)}" alt="${escapeHtml(pName)}" loading="lazy" onerror="this.src='image/placeholder-car.svg'">
            <div class="nav-card-info">
              <strong title="${escapeHtml(pName)}">#${escapeHtml(pSku)} ${escapeHtml(shortTitle)}</strong>
              <span title="${escapeHtml(shortSub)}">${escapeHtml(shortSub)}</span>
              <div class="nav-card-price">
                <span>Cọc ${depPct}%: ${formatVND(depAmt)}</span>
                <strong>${formatVND(pricing.finalPriceBox)}</strong>
              </div>
            </div>
          </div>
        `;
      }).join('');
    }
  }

  // 10. Đồng bộ thẻ xe trong Mega Menu Liberty Walk (#navMegaLbwkGrid)
  const lbwkGrid = document.getElementById('navMegaLbwkGrid');
  if (lbwkGrid) {
    const lbwkList = source.filter(p => matchesProductFilter(p, 'liberty-walk'));
    if (lbwkList.length > 0) {
      // 3 mẫu xe đặc trưng: S15 Presentation (#10), Huracán Gravity (#5), S15 #555 Drift (#52 hoặc Goodwood #55/#11)
      const targetLbwkIds = [10, 5, 52];
      let topLbwk = targetLbwkIds.map(id => lbwkList.find(p => Number(p.ProductId || p.id) === id)).filter(Boolean);
      if (topLbwk.length < 3) {
        const altIds = [55, 11, 17];
        for (const altId of altIds) {
          if (topLbwk.length >= 3) break;
          const altCar = lbwkList.find(p => Number(p.ProductId || p.id) === altId && !topLbwk.some(x => Number(x.ProductId || x.id) === altId));
          if (altCar) topLbwk.push(altCar);
        }
      }
      if (topLbwk.length < 3) {
        for (const p of lbwkList) {
          if (topLbwk.length >= 3) break;
          const curId = Number(p.ProductId || p.id);
          if (!topLbwk.some(x => Number(x.ProductId || x.id) === curId)) topLbwk.push(p);
        }
      }

      if (topLbwk.length > 0) {
        lbwkGrid.innerHTML = topLbwk.map(p => {
          const pid = Number(p.ProductId || p.id);
          const pSku = p.Sku || p.sku || 'MGT';
          const pName = p.Name || p.name || '';
          const pricing = getProductBoxCardPricing(p);
          let img = getProductGalleryImages(p)[0] || p.ImageUrl || p.imageUrl || 'image/placeholder-car.svg';
          let badgeText = 'LB★WORKS';
          let badgeBg = '#0f172a';
          let shortTitle = pName;
          let shortSub = p.EditionNote || p.editionNote || 'Liberty Walk Widebody';

          if (pid === 10) {
            badgeText = 'SILVIA S15';
            shortTitle = 'S15 Presentation';
            shortSub = 'Bản Box & Vỉ Card Trưng Bày';
            img = 'image/Minigt_s15chop_lbwk.jpg';
          } else if (pid === 5) {
            badgeText = 'HURACÁN GT';
            shortTitle = 'Huracán Gravity';
            shortSub = 'Bodykit tán đinh + Cánh Swan-Neck';
            img = 'image/mgt01055.webp';
          } else if (pid === 52) {
            badgeText = 'DRIFT #555';
            shortTitle = 'S15 #555 Drift';
            shortSub = 'Formula Drift Halloween Special';
            img = 'image/s15_1185.jpg';
          } else if (pid === 55 || pid === 11) {
            badgeText = 'GOODWOOD #23';
            shortTitle = 'S15 Goodwood #23';
            shortSub = 'Festival of Speed Limited Edition';
            img = 'image/minigt_618.jpg';
          }

          return `
            <div class="nav-mega-card" onclick="openQuickView(${pid})">
              <div class="nav-card-badge" style="background:${badgeBg}; color:#fff;">${badgeText}</div>
              <img src="${escapeHtml(img)}" alt="${escapeHtml(pName)}" loading="lazy" onerror="this.onerror=null; this.src='image/placeholder-car.svg'">
              <div class="nav-card-info">
                <strong title="${escapeHtml(pName)}">#${escapeHtml(pSku)} ${escapeHtml(shortTitle)}</strong>
                <span title="${escapeHtml(shortSub)}">${escapeHtml(shortSub)}</span>
                <div class="nav-card-price">
                  <span class="${pricing.hasDiscount ? 'tag-discount' : ''}">${pricing.hasDiscount ? `Giảm -${pricing.discountPercent}%` : 'Sẵn hàng'}</span>
                  <strong>${formatVND(pricing.finalPriceBox)}</strong>
                </div>
              </div>
            </div>
          `;
        }).join('');
      }
    }
  }

  // 11. Đồng bộ thẻ xe trong Mega Menu GT3 & F1 (#navMegaGt3Grid)
  const gt3Grid = document.getElementById('navMegaGt3Grid');
  if (gt3Grid) {
    const targetIds = [8, 7, 6, 4];
    const topGt3 = targetIds.map(id => source.find(p => Number(p.ProductId || p.id) === id)).filter(Boolean);
    if (topGt3.length === 4) {
      gt3Grid.innerHTML = topGt3.map(p => {
        const pid = Number(p.ProductId || p.id);
        const pSku = p.Sku || p.sku || 'MGT';
        const pName = p.Name || p.name || '';
        const pricing = getProductBoxCardPricing(p);
        const img = getProductGalleryImages(p)[0] || p.ImageUrl || p.imageUrl || 'image/placeholder-car.svg';

        let badgeText = 'GT3';
        let badgeBg = '#16a34a';
        let shortTitle = pName;
        let shortSub = p.EditionNote || p.editionNote || '';

        if (pid === 8) {
          badgeText = 'REXY #80';
          badgeBg = '#16a34a';
          shortTitle = 'Porsche 911 GT3 R Rexy #80';
          shortSub = 'Khủng Long Xanh Vô Địch Sebring';
        } else if (pid === 7) {
          badgeText = 'ROXY #77';
          badgeBg = '#ec4899';
          shortTitle = 'Porsche 911 GT3 R Roxy #77';
          shortSub = 'Khủng Long Hồng Road America';
        } else if (pid === 6) {
          badgeText = 'SKELETON #77';
          badgeBg = '#0f172a';
          shortTitle = 'Porsche GT3 R Skeleton #77';
          shortSub = 'Bản Xương Halloween Petit Le Mans';
        } else if (pid === 4) {
          badgeText = 'F1 RED BULL';
          badgeBg = '#e10600';
          shortTitle = 'Red Bull RB18 #1 Verstappen';
          shortSub = 'Vô Địch F1 Monaco Grand Prix';
        }

        return `
          <div class="nav-mega-card" onclick="openQuickView(${pid})">
            <div class="nav-card-badge" style="background:${badgeBg}; color:#fff;">${badgeText}</div>
            <img src="${escapeHtml(img)}" alt="${escapeHtml(pName)}" loading="lazy" onerror="this.src='image/placeholder-car.svg'">
            <div class="nav-card-info">
              <strong title="${escapeHtml(pName)}">${escapeHtml(shortTitle)}</strong>
              <span title="${escapeHtml(shortSub)}">${escapeHtml(shortSub)}</span>
              <div class="nav-card-price">
                <span>${pricing.hasDiscount ? `Giảm -${pricing.discountPercent}%` : 'Sẵn kho'}</span>
                <strong>${formatVND(pricing.finalPriceBox)}</strong>
              </div>
            </div>
          </div>
        `;
      }).join('');
    }
  }

  // 12. Đồng bộ thẻ xe trong Mega Menu Secret Chase (#navMegaSecretGrid)
  const secretGrid = document.getElementById('navMegaSecretGrid');
  if (secretGrid) {
    const targetChaseIds = [12, 35];
    const topChase = targetChaseIds.map(id => source.find(p => Number(p.ProductId || p.id) === id)).filter(Boolean);
    if (topChase.length >= 2) {
      secretGrid.innerHTML = topChase.slice(0, 2).map(p => {
        const pid = Number(p.ProductId || p.id);
        const pSku = p.Sku || p.sku || 'PR';
        const pName = p.Name || p.name || '';
        const pricing = getProductBoxCardPricing(p);
        let img = getProductGalleryImages(p)[0] || p.ImageUrl || p.imageUrl || 'image/placeholder-car.svg';

        let badgeText = 'SECRET CHASE';
        let shortTitle = pName;
        let shortSub = p.EditionNote || p.editionNote || 'Rarity 1/24';

        if (pid === 12) {
          badgeText = 'CHASE 1/24';
          shortTitle = '#PR640325 Supra GT300';
          shortSub = 'Top Secret Silver Chrome 1/24';
          img = 'image/Poprace_Supra_Secret.webp';
        } else if (pid === 35) {
          badgeText = 'SECRET STO';
          shortTitle = '#PR101 Huracán STO Secret';
          shortSub = 'Thân Mở Capo Trước & Sau';
          img = 'image/Poprace_Lambo_Secret.webp';
        }

        return `
          <div class="nav-mega-card" onclick="openQuickView(${pid})">
            <div class="nav-card-badge" style="background:#b45309; color:#fff;">${badgeText}</div>
            <img src="${escapeHtml(img)}" alt="${escapeHtml(pName)}" loading="lazy" onerror="this.src='image/placeholder-car.svg'">
            <div class="nav-card-info">
              <strong title="${escapeHtml(pName)}">${escapeHtml(shortTitle)}</strong>
              <span title="${escapeHtml(shortSub)}">${escapeHtml(shortSub)}</span>
              <div class="nav-card-price">
                <span class="${pricing.hasDiscount ? 'tag-discount' : ''}">${pricing.hasDiscount ? `Giảm -${pricing.discountPercent}%` : 'Sưu tầm'}</span>
                <strong>${formatVND(pricing.finalPriceBox)}</strong>
              </div>
            </div>
          </div>
        `;
      }).join('');
    }
  }
}
window.syncStaticShowcaseProducts = syncStaticShowcaseProducts;

// Bộ lọc tương tác chuyên sâu Paddock Khủng Long (Rexy #80, Roxy #77, Skeleton #77)
function filterDinoCards(category, event) {
  if (event && event.preventDefault) event.preventDefault();
  const tabs = document.querySelectorAll('.gt3-paddock-tabs .gt3-tab-pill');
  tabs.forEach(tab => {
    tab.classList.toggle('active', tab.getAttribute('data-dino-tab') === category);
  });

  const cards = document.querySelectorAll('#gt3-trio-grid .gt3-dino-card');
  cards.forEach(card => {
    if (category === 'all') {
      card.style.display = '';
      card.style.opacity = '1';
      card.style.transform = '';
      card.style.boxShadow = '';
    } else {
      let match = false;
      if (category === 'rexy' && card.classList.contains('rexy-theme')) match = true;
      if (category === 'roxy' && card.classList.contains('roxy-theme')) match = true;
      if (category === 'skeleton' && card.classList.contains('skeleton-theme')) match = true;

      if (match) {
        card.style.display = '';
        card.style.opacity = '1';
        card.style.transform = 'translateY(-4px)';
        card.style.boxShadow = '0 16px 36px rgba(15,23,42,0.16)';
      } else {
        card.style.display = 'none';
        card.style.transform = '';
        card.style.boxShadow = '';
      }
    }
  });
}
window.filterDinoCards = filterDinoCards;

// Đồng bộ sản phẩm giữa các tab đã được xử lý tập trung có chống lặp (dedup + debounce) trong initCustomerRealtimeOrderWatcher() qua sự kiện minigt:realtime.

// =====================================================================
// 5. RENDER CARD SẢN PHẨM GỌN ĐẸP CHUẨN COLLECTOR (CHỌN BOX / CARD & TRỪ % TRỰC TIẾP)
// =====================================================================
function getCardPriceSubHintText(pricing, activePack, isPreOrder, depPct, currentDeposit, currentBasePrice, currentFinalPrice, isEn) {
  if (isPreOrder) {
    return `${isEn ? `Deposit ${depPct}%:` : `Cọc ${depPct}%:`} ${formatVND(currentDeposit)}`;
  }
  if (pricing.hasDiscount && pricing.discountPercent > 0 && currentBasePrice > currentFinalPrice) {
    return `${isEn ? 'Save' : 'Giảm trực tiếp'} ${formatVND(currentBasePrice - currentFinalPrice)} (-${pricing.discountPercent}%)`;
  }
  if (pricing.packagingType === 'both' && pricing.finalPriceCard > pricing.finalPriceBox) {
    const diff = pricing.finalPriceCard - pricing.finalPriceBox;
    return activePack === 'box'
      ? (isEn ? `Box saves ${formatVND(diff)}` : `Box tiết kiệm ${formatVND(diff)}`)
      : (isEn ? 'Sealed Blister Card' : 'Vỉ nhựa Blister Seal');
  }
  if (activePack === 'card' || pricing.packagingType === 'card_only') {
    return isEn ? 'Official Blister Card' : 'Vỉ nhựa Blister nguyên seal';
  }
  return isEn ? 'Official Sealed Box' : 'Hộp nguyên seal chính hãng';
}

const STORE_BRAND_LOGO_SVGS = {
  f1: '<svg width="24" height="11" viewBox="0 0 60 24" fill="none"><path d="M4 20L16 6h28l-6 6H20l-6 8H4z" fill="#e10600"/><path d="M44 6h12L46 20h-9l7-14z" fill="#e10600"/></svg>',
  lbwk: '<svg width="28" height="12" viewBox="0 0 68 20"><rect width="68" height="20" rx="4" fill="#0f172a"/><text x="34" y="14" text-anchor="middle" fill="#fde047" font-size="11" font-weight="900" font-family="Inter,sans-serif">LB★WK</text></svg>',
  imsa: '<svg width="28" height="12" viewBox="0 0 68 20"><rect width="68" height="20" rx="4" fill="#059669"/><text x="34" y="14" text-anchor="middle" fill="#ffffff" font-size="10.5" font-weight="900" font-family="Inter,sans-serif">IMSA</text></svg>',
  porsche: '<svg width="15" height="17" viewBox="0 0 24 28"><path d="M3 2h18v14c0 6-9 10-9 10S3 22 3 16V2z" fill="#f59e0b" stroke="#0f172a" stroke-width="2"/><path d="M12 2v24M3 13h18" stroke="#dc2626" stroke-width="2.2"/></svg>',
  poprace: '<svg width="30" height="12" viewBox="0 0 74 20"><rect width="74" height="20" rx="4" fill="#dc2626"/><text x="37" y="14" text-anchor="middle" fill="#ffffff" font-size="10" font-weight="900" font-family="Inter,sans-serif">POPRACE</text></svg>',
  fast_furious: '<svg width="26" height="12" viewBox="0 0 64 20"><rect width="64" height="20" rx="4" fill="#1e293b"/><text x="32" y="14" text-anchor="middle" fill="#38bdf8" font-size="10.5" font-weight="900" font-family="Inter,sans-serif">F&amp;F</text></svg>',
  chase: '<svg width="28" height="12" viewBox="0 0 68 20"><rect width="68" height="20" rx="4" fill="#6d28d9"/><text x="34" y="14" text-anchor="middle" fill="#ffffff" font-size="10" font-weight="900" font-family="Inter,sans-serif">CHASE</text></svg>'
};

function parseStoreRibbonLogoConfig(raw) {
  const s = String(raw || '').trim();
  if (!s) return null;
  if (s.startsWith('{')) {
    try {
      const obj = JSON.parse(s);
      const src = String(obj.src || obj.key || '').trim();
      if (!src) return null;
      const orient = obj.orient === 'diagonal' ? 'diagonal' : 'horizontal';
      const rawRot = Number(obj.rot);
      const rot = Number.isFinite(rawRot) ? Math.max(-90, Math.min(90, Math.round(rawRot))) : (orient === 'diagonal' ? 45 : 0);
      return {
        src,
        w: Math.min(160, Math.max(16, parseInt(obj.w, 10) || 64)),
        h: Math.min(90, Math.max(12, parseInt(obj.h, 10) || 24)),
        orient,
        rot
      };
    } catch (_) {}
  }
  return { src: s, w: 64, h: 24, orient: 'horizontal', rot: 0 };
}

function renderBrandLogoBadgeHTML(brandLogoKey) {
  const cfg = parseStoreRibbonLogoConfig(brandLogoKey);
  if (!cfg) return '';
  const k = cfg.src;
  const inner = STORE_BRAND_LOGO_SVGS[k]
    ? STORE_BRAND_LOGO_SVGS[k]
    : `<img src="${escapeHtml(resolveStorefrontImageUrl(k))}" alt="Logo" loading="lazy" onerror="this.parentElement.style.display='none'">`;
  const cls = cfg.rot === 0 ? 'is-horizontal' : 'is-diagonal';
  return `<span class="card-top-ribbon-logo ${cls}" style="width:${cfg.w}px; height:${cfg.h}px; transform:rotate(${cfg.rot}deg) !important;" title="${escapeHtml(STORE_BRAND_LOGO_SVGS[k] ? k.toUpperCase() : 'Logo')}">${inner}</span>`;
}

function createProductCardHTML(p, idx = 0) {
  const isEn = typeof currentSiteLang !== 'undefined' && currentSiteLang === 'en';
  const pId = p.ProductId || p.id;
  const pName = p.Name || p.name || 'Mini GT 1:64';
  const pSku = p.Sku || p.sku || 'MGT0000';
  const pricing = getProductBoxCardPricing(p);
  const activePack = getSelectedPackForProduct(p);
  const galleryImages = getProductGalleryImages(p);
  const cardImgInitial = (activePack === 'card' && (p.cardImageUrl || p.CardImageUrl)) ? (p.cardImageUrl || p.CardImageUrl) : galleryImages[0];
  const pImg = resolveStorefrontImageUrl(cardImgInitial);
  const soldCount = getProductRealSoldCount(p);
  const statusVal = String(p.Status || p.status || 'in_stock').toLowerCase();
  const isPreOrder = statusVal === 'pre_order';
  const stockCount = typeof p.Stock === 'number' ? p.Stock : (typeof p.stock === 'number' ? p.stock : 0);
  const isOutOfStock = (!isPreOrder && stockCount <= 0 && !pricing.isBoxAvailable && !pricing.isCardAvailable) || statusVal === 'sold_out' || statusVal === 'out_of_stock' || Boolean(p.isOutOfStock);

  const currentFinalPrice = activePack === 'card' ? pricing.finalPriceCard : pricing.finalPriceBox;
  const currentBasePrice = activePack === 'card' ? pricing.priceCard : pricing.priceBox;
  const expDelivery = p.ExpectedDelivery || p.expectedDelivery || (isPreOrder ? 'Tháng 11/2026' : null);
  const depPct = Number(p.DepositPercent || p.depositPercent || 30);
  const currentDeposit = Math.round((currentFinalPrice * (depPct / 100)) / 1000) * 1000;

  const hasDiscount = !isOutOfStock && pricing.hasDiscount && pricing.discountPercent > 0;
  const discountPct = pricing.discountPercent;

  // 1. Badge góc trái trên: -% giảm giá, Pre-Order hoặc Hết hàng
  let statusBadge = '';
  if (isOutOfStock) {
    statusBadge = `<span class="card-badge-soldout">${isEn ? 'Sold Out' : 'Hết hàng'}</span>`;
  } else if (hasDiscount) {
    statusBadge = `<span class="card-badge-discount">-${discountPct}%</span>`;
  } else if (isPreOrder) {
    statusBadge = `<span class="card-badge-preorder">PRE-ORDER</span>`;
  }

  // 2. Dải băng góc phải trên: Tự động nhận diện LB★WORKS, GT3 IMSA, FORMULA 1, BOX SET, CHASE
  const catSlug = String(p.CategorySlug || p.categorySlug || '').toLowerCase();
  const rawName = (pName + ' ' + (p.EditionNote || '')).toLowerCase();
  let ribbonTag = null;
  if (catSlug === 'liberty-walk' || rawName.includes('lb') || rawName.includes('liberty') || rawName.includes('lbwk')) {
    ribbonTag = { text: 'LB★WORKS', type: 'lbwk' };
  } else if (catSlug === 'gt-racing' || catSlug === 'gt3' || rawName.includes('gt3') || rawName.includes('rexy') || rawName.includes('roxy') || rawName.includes('skeleton') || rawName.includes('imsa')) {
    ribbonTag = { text: 'GT3 IMSA', type: 'gt3' };
  } else if (catSlug === 'f1-racing' || catSlug === 'f1' || rawName.includes('f1') || rawName.includes('red bull') || rawName.includes('amr24')) {
    ribbonTag = { text: 'F1 RACING', type: 'f1' };
  } else if (catSlug === 'box-sets' || rawName.includes('box set') || rawName.includes('set 4') || rawName.includes('combo')) {
    ribbonTag = { text: 'BOX SET', type: 'set' };
  } else if (rawName.includes('chase') || rawName.includes('secret')) {
    ribbonTag = { text: 'CHASE 1/24', type: 'chase' };
  }

  const ribbonLogoHtml = renderBrandLogoBadgeHTML(p.brandLogoKey || p.brand_logo_key || '');
  const customRibbonLabel = String(p.ribbonLabel || p.ribbon_label || '').trim();
  const customRibbonColor = String(p.ribbonColor || p.ribbon_color || '').trim() || '#e10600';
  const rawRibbonRot = Number(p.ribbonRot ?? p.ribbon_rot);
  const customRibbonRot = Number.isFinite(rawRibbonRot) ? Math.max(-90, Math.min(90, Math.round(rawRibbonRot))) : 45;
  const customRibbonStyle = customRibbonRot === 0
    ? `background:${escapeHtml(customRibbonColor)} !important; color:#ffffff !important; top:10px !important; right:10px !important; width:auto !important; border-radius:5px !important; transform:rotate(0deg) !important;`
    : `background:${escapeHtml(customRibbonColor)} !important; color:#ffffff !important; transform:rotate(${customRibbonRot}deg) !important;`;
  const boxImgScale = Number.isFinite(Number(p.boxImgScale ?? p.box_img_scale)) && Number(p.boxImgScale ?? p.box_img_scale) > 0
    ? Math.max(60, Math.min(180, Math.round(Number(p.boxImgScale ?? p.box_img_scale))))
    : 100;
  const cardImgScale = Number.isFinite(Number(p.cardImgScale ?? p.card_img_scale)) && Number(p.cardImgScale ?? p.card_img_scale) > 0
    ? Math.max(60, Math.min(180, Math.round(Number(p.cardImgScale ?? p.card_img_scale))))
    : 100;
  const activeImgScale = activePack === 'card' ? cardImgScale : boxImgScale;
  const ribbonHtml = ribbonLogoHtml
    ? ribbonLogoHtml
    : (customRibbonLabel
      ? `<span class="card-top-ribbon ribbon-custom" style="${customRibbonStyle}">${escapeHtml(customRibbonLabel)}</span>`
      : (ribbonTag ? `<span class="card-top-ribbon ribbon-${ribbonTag.type}">${ribbonTag.text}</span>` : ''));
  const wishRibbonClass = (ribbonLogoHtml || customRibbonLabel || ribbonTag) ? 'has-ribbon' : '';
  const rawCarNum = String(p.CarNumber || p.carNumber || '').trim();
  const carNum = rawCarNum || (pSku ? String(pSku).replace(/^(MGTS00|MGT00|MGT0|MGT|PR640|PR64|KH64|TH6400)/i, '').replace(/^0+/, '') : '') || '64';
  const isWish = isInWishlist(pId);

  // 3. Thanh chọn Box / Card chuẩn 1 dòng đồng nhất chiều cao (không hiển thị giá ảo cho bản không phát hành)
  const isBoxDisabled = !pricing.isBoxAvailable;
  const isCardDisabled = !pricing.isCardAvailable;
  const boxReasonFull = pricing.packagingType === 'card_only'
    ? (isEn ? 'Not produced in Box' : 'Hãng không phát hành bản Box')
    : (pricing.stockBox <= 0 ? (isEn ? 'Out of Box stock' : 'Tạm hết bản Box') : '');
  const cardReasonFull = pricing.packagingType === 'box_only'
    ? (isEn ? 'Not produced in Card' : 'Hãng không phát hành bản Card')
    : (pricing.stockCard <= 0 ? (isEn ? 'Out of Card stock' : 'Tạm hết bản Card') : '');

  const boxShortStatus = pricing.packagingType === 'card_only'
    ? (isEn ? 'N/A' : 'Không có')
    : (isEn ? 'Sold out' : 'Hết hàng');
  const cardShortStatus = pricing.packagingType === 'box_only'
    ? (isEn ? 'N/A' : 'Không có')
    : (isEn ? 'Sold out' : 'Hết hàng');

  const packSwitchHtml = `
    <div class="card-pack-switch" role="group" aria-label="Chọn Box hoặc Card">
      <button type="button"
        class="card-pack-btn is-box ${activePack === 'box' && !isBoxDisabled ? 'active' : ''} ${isBoxDisabled ? 'pack-unavailable' : ''}"
        ${isBoxDisabled ? `disabled title="${escapeHtml(boxReasonFull)}"` : ''}
        onclick="selectCardPackaging(${pId}, 'box', event)">
        <span class="pack-label"><i class="fa-solid fa-cube"></i> Box</span>
        ${isBoxDisabled
          ? `<span class="pack-unavail-tag">${boxShortStatus}</span>`
          : `<span class="pack-price">${formatVND(pricing.finalPriceBox)}</span>`}
      </button>
      <button type="button"
        class="card-pack-btn is-card ${activePack === 'card' && !isCardDisabled ? 'active' : ''} ${isCardDisabled ? 'pack-unavailable' : ''}"
        ${isCardDisabled ? `disabled title="${escapeHtml(cardReasonFull)}"` : ''}
        onclick="selectCardPackaging(${pId}, 'card', event)">
        <span class="pack-label"><i class="fa-solid fa-shield-halved"></i> Card</span>
        ${isCardDisabled
          ? `<span class="pack-unavail-tag">${cardShortStatus}</span>`
          : `<span class="pack-price">${formatVND(pricing.finalPriceCard)}</span>`}
      </button>
    </div>
  `;

  let priceBlockHtml = '';
  let actionBtnHtml = '';

  if (isOutOfStock) {
    priceBlockHtml = `
      <div class="price-box">
        <div class="price-soldout-label">${isEn ? 'OUT OF STOCK' : 'HẾT HÀNG'}</div>
        <span class="price-soldout-sub">${isEn ? 'Temporarily out of stock' : 'Tạm hết tồn kho'}</span>
      </div>
    `;
    actionBtnHtml = `<button type="button" class="card-btn-soldout" disabled>${isEn ? 'Sold Out' : 'Hết hàng'}</button>`;
  } else {
    const oldPriceHtml = (hasDiscount && currentBasePrice > currentFinalPrice)
      ? `<span class="old-price" id="cardOldPrice_${pId}">${formatVND(currentBasePrice)}</span>`
      : `<span class="old-price" id="cardOldPrice_${pId}" style="display:none;"></span>`;

    const hintText = getCardPriceSubHintText(pricing, activePack, isPreOrder, depPct, currentDeposit, currentBasePrice, currentFinalPrice, isEn);
    const hintClass = (isPreOrder || hasDiscount) ? 'card-deposit-hint' : 'card-official-hint';

    priceBlockHtml = `
      <div class="price-box">
        <div class="price-main-row">
          <span class="current-price" id="cardCurrPrice_${pId}">${formatVND(currentFinalPrice)}</span>
          ${oldPriceHtml}
        </div>
        <span class="${hintClass}" id="cardSubHint_${pId}">${escapeHtml(hintText)}</span>
      </div>
    `;

    if (isPreOrder) {
      actionBtnHtml = `<button type="button" class="card-btn-preorder" onclick="handleCardAction(${pId}, event)"><i class="fa-solid fa-calendar-plus"></i> ${isEn ? 'Pre-Order' : 'Đặt cọc'}</button>`;
    } else {
      actionBtnHtml = `<button type="button" class="card-btn-buy" onclick="handleCardAction(${pId}, event)"><i class="fa-solid fa-bag-shopping"></i> ${isEn ? 'Buy Now' : 'Mua ngay'}</button>`;
    }
  }

  const statusPillText = isOutOfStock
    ? (isEn ? 'Sold Out' : 'Hết hàng')
    : (isPreOrder ? 'Pre-Order' : (isEn ? 'In Stock' : 'Sẵn hàng'));
  const statusPillMod = isOutOfStock ? 'is-out' : (isPreOrder ? 'is-pre' : 'is-in');

  let editionLabel = p.EditionNote || p.editionNote || (isEn ? 'Alloy Body • Rubber Tires' : 'Thân kim loại • Lốp cao su');
  if (isEn && editionLabel) {
    editionLabel = editionLabel
      .replace(/Thân kim loại • Lốp cao su/gi, 'Alloy Body • Rubber Tires')
      .replace(/Bản kỷ niệm 50 năm/gi, '50th Anniversary Edition')
      .replace(/Bản giới hạn/gi, 'Limited Edition')
      .replace(/Độc quyền/gi, 'Exclusive')
      .replace(/Nguyên seal/gi, 'Factory Sealed');
  }
  const scaleLabel = p.Scale || p.scale || '1:64';

  const cleanShortEta = expDelivery
    ? String(expDelivery).split('(')[0].trim()
    : (isEn ? 'Nov 2026' : 'Tháng 11/2026');
  const dispEtaChip = isEn
    ? `ETA: ${cleanShortEta.replace('Tháng ', 'M')}`
    : `Dự kiến: ${cleanShortEta}`;

  const soldBadgeHtml = soldCount > 0
    ? `<span class="card-sold-badge has-sales" data-sold-badge-id="${pId}"><i class="fa-solid fa-circle-check"></i> ${isEn ? `Sold ${soldCount}` : `Đã bán ${soldCount}`}</span>`
    : `<span class="card-sold-badge zero-sales" data-sold-badge-id="${pId}">${isEn ? 'Sold 0' : 'Đã bán 0'}</span>`;

  return `
    <article class="product-card ${isOutOfStock ? 'is-card-soldout' : ''}" data-id="${pId}" data-pack="${activePack}" data-box-scale="${boxImgScale}" data-card-scale="${cardImgScale}" style="--stagger-idx: ${idx % 12};">
      <div class="card-image-box">
        ${statusBadge ? `<div class="card-badge-top-left">${statusBadge}</div>` : ''}
        ${ribbonHtml}
        <button type="button" class="card-wishlist-btn ${isWish ? 'active' : ''} ${wishRibbonClass}" title="${isEn ? 'Save to Wishlist' : 'Lưu vào danh sách yêu thích'}" onclick="toggleWishlist(${pId}, event)">
          <i class="${isWish ? 'fa-solid' : 'fa-regular'} fa-heart"></i>
        </button>
        <img class="card-image" src="${escapeHtml(pImg)}" alt="${escapeHtml(pName)}" style="--card-img-scale: ${(activeImgScale / 100).toFixed(2)};" loading="lazy" onerror="this.onerror=null; this.src='image/hero-banner.jpg';">
        <span class="card-car-num" onclick="openQuickView(${pId})" title="${isEn ? `Release #${escapeHtml(String(carNum))} (${escapeHtml(pSku)})` : `Mã số xe #${escapeHtml(String(carNum))} (${escapeHtml(pSku)})`}" style="cursor:pointer;"><span class="play-icon">▶</span> ${escapeHtml(String(carNum))}</span>
        ${galleryImages.length > 1 ? `<span class="card-photo-count-pill" onclick="openQuickView(${pId})" title="${isEn ? `${galleryImages.length} product photos` : `${galleryImages.length} ảnh chi tiết`}" style="cursor:pointer;"><i class="fa-regular fa-images"></i> ${galleryImages.length}</span>` : ''}
        <span class="card-scale-pill">${activePack === 'card' ? 'CARD BLISTER' : 'BOX SEAL'}</span>

        <div class="card-hover-overlay">
          <button type="button" class="card-hover-btn btn-view" onclick="openQuickView(${pId})"><i class="fa-regular fa-eye"></i> ${isEn ? 'Details' : 'Chi tiết'}</button>
          ${!isOutOfStock ? `<button type="button" class="card-hover-btn btn-buy" onclick="handleCardAction(${pId}, event)"><i class="fa-solid ${isPreOrder ? 'fa-calendar-plus' : 'fa-bag-shopping'}"></i> ${isPreOrder ? (isEn ? 'Pre-Order' : 'Đặt cọc') : (isEn ? 'Buy Now' : 'Mua ngay')}</button>` : ''}
        </div>
      </div>
      <div class="card-body">
        <div class="card-brand-sku-row">
          <span class="card-sku-code">#${escapeHtml(pSku)}</span>
          <div class="card-status-sold-group">
            ${soldBadgeHtml}
            <span class="card-stock-pill ${statusPillMod}">${statusPillText}</span>
          </div>
        </div>
        <h3 class="product-title" onclick="openQuickView(${pId})" title="${escapeHtml(pName)}">${escapeHtml(pName)}</h3>
        <div class="card-collector-specs ${isPreOrder ? 'is-preorder-spec' : ''}">
          <span class="spec-chip"><i class="fa-solid fa-layer-group"></i> ${escapeHtml(scaleLabel)} Diecast</span>
          ${isPreOrder
            ? `<span class="spec-eta" title="${escapeHtml(expDelivery || '')}"><i class="fa-regular fa-calendar-check"></i> ${escapeHtml(dispEtaChip)}</span>`
            : `<span class="spec-edition" title="${escapeHtml(editionLabel)}">${escapeHtml(editionLabel)}</span>`}
        </div>
        ${packSwitchHtml}
        <div class="card-footer">
          ${priceBlockHtml}
          ${actionBtnHtml}
        </div>
      </div>
    </article>
  `;
}

function selectCardPackaging(productId, packType, event) {
  if (event && event.stopPropagation) event.stopPropagation();
  const normalizedPack = packType === 'card' ? 'card' : 'box';

  const prod = (allProducts && allProducts.length ? allProducts : FALLBACK_PRODUCTS).find(p => (p.ProductId || p.id) == productId);
  if (!prod) return;

  const isEn = typeof currentSiteLang !== 'undefined' && currentSiteLang === 'en';
  const pricing = getProductBoxCardPricing(prod);

  // Không cho phép chuyển sang quy cách không được mở bán hoặc đã hết hàng
  if (normalizedPack === 'card' && !pricing.isCardAvailable) return;
  if (normalizedPack === 'box' && !pricing.isBoxAvailable) return;

  selectedCardPackaging[productId] = normalizedPack;
  const finalPrice = normalizedPack === 'card' ? pricing.finalPriceCard : pricing.finalPriceBox;
  const basePrice = normalizedPack === 'card' ? pricing.priceCard : pricing.priceBox;
  const isPreOrder = String(prod.Status || prod.status || '').toLowerCase() === 'pre_order';
  const depPct = Number(prod.DepositPercent || prod.depositPercent || 30);
  const depAmt = Math.round((finalPrice * (depPct / 100)) / 1000) * 1000;

  // Cập nhật nhanh DOM trên tất cả card của sản phẩm này (kể cả trên catalog grid và chuyên trang GT3 Dino)
  const cardImgUrl = prod.cardImageUrl || prod.CardImageUrl;
  const gallery = getProductGalleryImages(prod);
  const boxImgUrl = (gallery && gallery.length > 0) ? gallery[0] : (prod.ImageUrl || prod.imageUrl || prod.image || prod.Image);
  const targetImg = (normalizedPack === 'card' && cardImgUrl) ? cardImgUrl : boxImgUrl;

  document.querySelectorAll(`.product-card[data-id="${productId}"], .gt3-dino-card[data-id="${productId}"], .lbwk-hero-feature[data-id="${productId}"], .lbwk-mini-spotlight[data-id="${productId}"]`).forEach(cardEl => {
    cardEl.setAttribute('data-pack', normalizedPack);
    const btns = cardEl.querySelectorAll('.card-pack-btn');
    if (btns.length >= 2) {
      btns[0].classList.toggle('active', normalizedPack === 'box');
      btns[1].classList.toggle('active', normalizedPack === 'card');
    }

    // Tự động chuyển đổi ảnh card tương ứng (Ảnh Vỉ Card vs Ảnh Hộp Box)
    if (targetImg) {
      const resolvedTarget = resolveStorefrontImageUrl(targetImg);
      const imgEl = cardEl.querySelector('img.card-image, .card-image-box img, .gt3-dino-img-wrap img, .card-img-wrap img, .product-image img, .gt3-card-img-wrap img, img.product-img, img.gt3-card-image, .lbwk-feature-img-box img, img');
      if (imgEl) {
        imgEl.loading = 'eager';
        if (imgEl.src !== resolvedTarget) {
          imgEl.src = resolvedTarget;
        }
        const rawScale = normalizedPack === 'card'
          ? (prod.cardImgScale ?? prod.card_img_scale ?? cardEl.getAttribute('data-card-scale') ?? 100)
          : (prod.boxImgScale ?? prod.box_img_scale ?? cardEl.getAttribute('data-box-scale') ?? 100);
        const sVal = Math.max(60, Math.min(180, Math.round(Number(rawScale) || 100)));
        if (imgEl.classList.contains('card-image')) {
          imgEl.style.setProperty('--card-img-scale', (sVal / 100).toFixed(2));
        }
      }
    }

    const scalePill = cardEl.querySelector('.card-scale-pill');
    if (scalePill) scalePill.textContent = normalizedPack === 'card' ? 'CARD BLISTER' : 'BOX SEAL';

    // Cập nhật các nút lbwk-pack-btn
    const lbwkPackBtns = cardEl.querySelectorAll('.lbwk-pack-btn');
    if (lbwkPackBtns.length >= 2) {
      lbwkPackBtns[0].classList.toggle('active', normalizedPack === 'box');
      lbwkPackBtns[1].classList.toggle('active', normalizedPack === 'card');
    }

    // Cập nhật các nút mini-pack-chip
    const miniChips = cardEl.querySelectorAll('.mini-pack-chip');
    if (miniChips.length >= 2) {
      miniChips[0].classList.toggle('active', normalizedPack === 'box');
      miniChips[1].classList.toggle('active', normalizedPack === 'card');
    }

    const currEl = cardEl.querySelector('.current-price') || cardEl.querySelector('.gt3-price-group strong');
    if (currEl) currEl.textContent = formatVND(finalPrice);

    // Cập nhật giá trên LBWK Hero Feature & LBWK Mini Spotlight
    const lbwkHeroPrice = cardEl.querySelector('.lbwk-price-val');
    if (lbwkHeroPrice) lbwkHeroPrice.textContent = formatVND(finalPrice);
    const lbwkHeroCaption = cardEl.querySelector('.lbwk-price-caption');
    if (lbwkHeroCaption) {
      lbwkHeroCaption.textContent = normalizedPack === 'card' ? (isEn ? 'Blister Card Price:' : 'Giá Bản Vỉ Card:') : (isEn ? 'Price from (Box):' : 'Giá từ (Bản Box):');
    }
    const lbwkMiniPrice = cardEl.querySelector('.lbwk-mini-price');
    if (lbwkMiniPrice) {
      if (pricing.hasDiscount && basePrice > finalPrice) {
        lbwkMiniPrice.innerHTML = `<span style="font-size:11px; text-decoration:line-through; color:#94a3b8; font-weight:600; margin-right:4px;">${formatVND(basePrice)}</span><span style="color:#e10600; font-weight:800;">${formatVND(finalPrice)}</span>`;
      } else {
        lbwkMiniPrice.textContent = formatVND(finalPrice);
      }
    }

    const dinoSubEl = cardEl.querySelector('.gt3-price-group span');
    if (dinoSubEl) {
      const diff = Math.abs(pricing.finalPriceCard - pricing.finalPriceBox);
      dinoSubEl.textContent = normalizedPack === 'card'
        ? (isEn ? 'Blister Display Card' : 'Bản Vỉ Card Trưng Bày')
        : (isEn ? `Bản Hộp Giấy (Box Tiết Kiệm ${formatVND(diff)})` : `Bản Hộp Giấy (Box Tiết Kiệm ${formatVND(diff)})`);
    }

    const oldEl = cardEl.querySelector('.old-price');
    if (oldEl) {
      if (pricing.hasDiscount && basePrice > finalPrice) {
        oldEl.textContent = formatVND(basePrice);
        oldEl.style.display = 'inline';
      } else {
        oldEl.style.display = 'none';
      }
    }

    const hintEl = cardEl.querySelector('.card-deposit-hint, .card-official-hint');
    if (hintEl) {
      hintEl.textContent = getCardPriceSubHintText(pricing, normalizedPack, isPreOrder, depPct, depAmt, basePrice, finalPrice, isEn);
    }
  });

  // Đồng bộ tất cả slide Spotlight động trên Hero Banner (theo data-spotlight-product-id)
  document.querySelectorAll(`.hero-slide[data-spotlight-product-id="${productId}"]`).forEach(sl => {
    const boxBtn = sl.querySelector('.js-hero-box-btn');
    const cardBtn = sl.querySelector('.js-hero-card-btn');
    const prodImg = sl.querySelector('.js-hero-prod-img');
    const buyBtn = sl.querySelector('.js-hero-buy-btn');
    if (boxBtn) boxBtn.classList.toggle('active', normalizedPack === 'box');
    if (cardBtn) cardBtn.classList.toggle('active', normalizedPack === 'card');
    if (prodImg) {
      const bSrc = prodImg.getAttribute('data-box-img') || '';
      const cSrc = prodImg.getAttribute('data-card-img') || '';
      const nextSrc = normalizedPack === 'card' ? (cSrc || bSrc) : (bSrc || cSrc);
      if (nextSrc) prodImg.src = nextSrc;
    }
    if (buyBtn && buyBtn.getAttribute('data-action') === 'buy_product') {
      buyBtn.innerHTML = `<i class="fa-solid fa-bag-shopping"></i> <span>${normalizedPack === 'card' ? `Mua ngay Bản Card (${formatVND(finalPrice)})` : `Mua ngay Bản Box (${formatVND(finalPrice)})`}</span>`;
    }
  });

  // Tương tác đa chiều: Nếu sản phẩm thuộc Slide 2 (S15) hoặc Slide 3 (F1 RB18) tĩnh trên Hero Banner, cập nhật trực tiếp banner
  if (Number(productId) === 10) {
    const s15BoxBtn = document.getElementById('heroS15BoxBtn');
    const s15CardBtn = document.getElementById('heroS15CardBtn');
    const s15Img = document.getElementById('heroS15SlideImg');
    const s15BuyBtn = document.getElementById('heroS15BuyBtn');
    if (s15BoxBtn && s15CardBtn) {
      s15BoxBtn.classList.toggle('active', normalizedPack === 'box');
      s15CardBtn.classList.toggle('active', normalizedPack === 'card');
    }
    if (s15Img) {
      s15Img.src = normalizedPack === 'card' ? resolveStorefrontImageUrl(cardImgUrl || '/api/images/70') : 'image/Minigt_s15chop_lbwk.jpg';
    }
    if (s15BuyBtn) {
      s15BuyBtn.innerHTML = `<i class="fa-solid fa-bag-shopping"></i> <span>${normalizedPack === 'card' ? 'Mua ngay Bản Card (1.700.000đ)' : 'Mua ngay Bản Box (999.999đ)'}</span>`;
    }
  }
  if (Number(productId) === 4) {
    const f1BoxBtn = document.getElementById('heroF1BoxBtn');
    const f1CardBtn = document.getElementById('heroF1CardBtn');
    const f1Img = document.getElementById('heroF1SlideImg');
    const f1BuyBtn = document.getElementById('heroF1BuyBtn');
    if (f1BoxBtn && f1CardBtn) {
      f1BoxBtn.classList.toggle('active', normalizedPack === 'box');
      f1CardBtn.classList.toggle('active', normalizedPack === 'card');
    }
    if (f1Img && cardImgUrl) {
      f1Img.src = normalizedPack === 'card' ? resolveStorefrontImageUrl(cardImgUrl) : 'image/f1_redbull.jpg';
    }
    const targetF1Prod = (Array.isArray(allProducts) && allProducts.length > 0)
      ? allProducts.find(p => Number(p.ProductId || p.id) === 4)
      : null;
    const f1Pricing = targetF1Prod ? getProductBoxCardPricing(targetF1Prod) : { finalPriceBox: 738000, finalPriceCard: 972000 };
    const curF1Price = normalizedPack === 'card' ? f1Pricing.finalPriceCard : f1Pricing.finalPriceBox;

    if (f1BuyBtn) {
      f1BuyBtn.innerHTML = `<i class="fa-solid fa-flag-checkered"></i> <span>${normalizedPack === 'card' ? `Mua ngay Bản Card (${formatVND(curF1Price)})` : `Mua ngay Bản Box (${formatVND(curF1Price)})`}</span>`;
    }
  }

  // Đồng bộ tức thì nếu Modal Chi Tiết Sản Phẩm (Quick View) đang mở sản phẩm này
  if (typeof activeQuickViewState !== 'undefined' && activeQuickViewState && Number(activeQuickViewState.productId) === Number(productId) && Array.isArray(activeQuickViewState.images)) {
    if (normalizedPack === 'card') {
      const cardIdx = findImageIndexInGallery(activeQuickViewState.images, cardImgUrl);
      if (cardIdx !== -1) {
        activeQuickViewState.activeIndex = cardIdx;
      } else if (cardImgUrl) {
        activeQuickViewState.images.splice(1, 0, resolveStorefrontImageUrl(cardImgUrl));
        activeQuickViewState.activeIndex = 1;
      }
      refreshQuickViewGalleryDOM();
    } else if (normalizedPack === 'box') {
      activeQuickViewState.activeIndex = 0;
      refreshQuickViewGalleryDOM();
    }
  }
}
window.selectCardPackaging = selectCardPackaging;

function switchHeroSlidePack(productId, packType, btnEl, ev) {
  const e = ev || (typeof window !== 'undefined' ? window.event : null);
  if (e && typeof e.stopPropagation === 'function') e.stopPropagation();
  selectCardPackaging(productId, packType, e);
}
window.switchHeroSlidePack = switchHeroSlidePack;

function renderPreOrderQuickRow() {
  const container = document.getElementById('preorderQuickRow');
  if (!container) return;
  if (!Array.isArray(allProducts) || allProducts.length === 0) {
    container.innerHTML = '';
    return;
  }

  const isEn = typeof currentSiteLang !== 'undefined' && currentSiteLang === 'en';
  const preList = allProducts.filter(p => String(p.Status || p.status || '').toLowerCase() === 'pre_order');
  const sourceList = (preList.length > 0 ? preList : allProducts.filter(p => String(p.Status || p.status || '').toLowerCase() === 'in_stock')).slice(0, 3);

  container.innerHTML = sourceList.map(p => {
    const pId = p.ProductId || p.id;
    const pricing = getProductBoxCardPricing(p);
    const soldCount = getProductRealSoldCount(p);
    const isPre = String(p.Status || p.status || '').toLowerCase() === 'pre_order';
    return `
      <div class="preorder-quick-card">
        <div>
          <div class="quick-card-meta">#${escapeHtml(p.Sku || p.sku || 'MGT')} • ${isEn ? `Sold ${soldCount}` : `Đã bán ${soldCount}`}</div>
          <div class="quick-card-price">
            ${formatVND(pricing.finalPriceBox)}
            ${pricing.hasDiscount ? `<span class="quick-card-old">${formatVND(pricing.priceBox)}</span>` : ''}
          </div>
        </div>
        <button class="btn-quick-deposit" onclick="handleCardAction(${pId}, event)">+ ${isPre ? (isEn ? 'Pre-Order' : 'Đặt cọc') : (isEn ? 'Buy Now' : 'Mua ngay')}</button>
      </div>
    `;
  }).join('');
}

// =====================================================================
// 6. RENDER CÁC KHU VỰC SẢN PHẨM & PHÂN TRANG CATALOGUE (PAGINATION)
// =====================================================================
let catalogCurrentPage = 1;
const CATALOG_PER_PAGE = 8;

function handleCatalogSort(sortVal) {
  startSiteProgressBar();
  currentSort = sortVal;
  catalogCurrentPage = 1;
  renderProductsGrid();
  setTimeout(() => finishSiteProgressBar(), 180);
}

function handleCatalogBrandChange(brandVal) {
  startSiteProgressBar();
  currentBrandFilter = brandVal;
  catalogCurrentPage = 1;
  renderProductsGrid();
  setTimeout(() => finishSiteProgressBar(), 180);
}

function getProductAssignedCategoryIds(p) {
  if (!p) return [];
  const ids = [];
  const add = (v) => {
    const n = parseInt(v, 10);
    if (!Number.isNaN(n) && n > 0 && !ids.includes(n)) ids.push(n);
  };
  if (p.CategoryId != null) add(p.CategoryId);
  if (p.categoryId != null) add(p.categoryId);
  const rawExtra = p.CategoryIds || p.categoryIds || p.ExtraCategoryIds || p.extraCategoryIds || (p.category && p.category.ids);
  if (Array.isArray(rawExtra)) {
    rawExtra.forEach(add);
  } else if (typeof rawExtra === 'string' && rawExtra.trim()) {
    try {
      const parsed = JSON.parse(rawExtra);
      if (Array.isArray(parsed)) parsed.forEach(add);
      else add(parsed);
    } catch (_) {
      rawExtra.split(',').forEach(s => add(s.trim()));
    }
  }
  return ids;
}

function matchesProductFilter(p, filterKey) {
  if (!p) return false;
  if (!filterKey || filterKey === 'all') return true;

  const stockVal = (typeof p.Stock === 'number') ? p.Stock : (typeof p.stock === 'number' ? p.stock : 10);
  const st = String(p.Status || p.status || 'in_stock').toLowerCase();
  const isOutOfStock = stockVal <= 0 || st === 'sold_out' || st === 'out_of_stock' || Boolean(p.isOutOfStock);

  if (filterKey === 'bestseller') {
    const anyRealSales = Array.isArray(allProducts) && allProducts.some(item => getProductRealSoldCount(item) > 0);
    if (anyRealSales) {
      return getProductRealSoldCount(p) > 0;
    }
    return Boolean(p.IsBestSeller || p.IsFeatured);
  }
  if (filterKey === 'in_stock') {
    return !isOutOfStock && st !== 'pre_order';
  }
  if (filterKey === 'pre_order') {
    return st === 'pre_order';
  }

  const assignedIds = getProductAssignedCategoryIds(p);
  const primarySlug = String(p.CategorySlug || p.categorySlug || (p.category && p.category.slug) || '').toLowerCase();
  const primaryName = String(p.CategoryName || p.categoryName || (p.category && p.category.name) || '').toLowerCase();

  const defaultSlugById = {
    1: 'liberty-walk',
    2: 'f1-racing',
    3: 'gt-racing',
    4: 'box-sets',
    5: 'partner',
    6: 'minigt',
    7: 'fast-furious'
  };

  const assignedSlugs = new Set();
  const assignedNames = new Set();
  if (primarySlug) assignedSlugs.add(primarySlug);
  if (primaryName) assignedNames.add(primaryName);

  assignedIds.forEach(cid => {
    if (defaultSlugById[cid]) assignedSlugs.add(defaultSlugById[cid]);
    if (Array.isArray(appCategories) && appCategories.length > 0) {
      const found = appCategories.find(c => Number(c.id || c.CategoryId) === Number(cid));
      if (found) {
        const s = String(found.slug || found.Slug || '').toLowerCase();
        const nm = String(found.name || found.Name || '').toLowerCase();
        if (s) assignedSlugs.add(s);
        if (nm) assignedNames.add(nm);
      }
    }
  });

  const targetKey = String(filterKey).toLowerCase();
  const aliasToSlug = {
    'lbwk': 'liberty-walk',
    'liberty-walk': 'liberty-walk',
    'f1': 'f1-racing',
    'f1-racing': 'f1-racing',
    'ao_racing': 'gt-racing',
    'gt-racing': 'gt-racing',
    'box_sets': 'box-sets',
    'box-sets': 'box-sets',
    'chase': 'partner',
    'partner': 'partner',
    'minigt': 'minigt',
    'fast-furious': 'fast-furious'
  };
  const canonicalSlug = aliasToSlug[targetKey] || targetKey;

  if (assignedSlugs.has(canonicalSlug) || assignedSlugs.has(targetKey)) {
    return true;
  }
  if (/^\d+$/.test(targetKey) && assignedIds.includes(parseInt(targetKey, 10))) {
    return true;
  }
  for (const nm of assignedNames) {
    if (nm === targetKey || nm.includes(targetKey)) return true;
  }

  // Nếu sản phẩm đã được gán CategoryId/ExtraCategoryIds rõ ràng từ DB, tôn trọng danh mục Admin đã tích chọn
  if (assignedIds.length > 0 || assignedSlugs.size > 0) {
    return false;
  }

  const name = String(p.Name || p.name || '').toLowerCase();
  const sku = String(p.Sku || p.sku || '').toUpperCase();
  const note = String(p.EditionNote || p.editionNote || '').toLowerCase();

  if (canonicalSlug === 'liberty-walk') {
    return name.includes('lb') || note.includes('liberty');
  }
  if (canonicalSlug === 'partner') {
    return sku.startsWith('PR') || sku.startsWith('TH') || name.includes('secret') || name.includes('chase');
  }
  if (canonicalSlug === 'f1-racing') {
    return name.includes('f1') || name.includes('red bull') || name.includes('amr24');
  }
  if (canonicalSlug === 'box-sets') {
    return name.includes('box') || name.includes('set') || name.includes('combo');
  }
  if (canonicalSlug === 'gt-racing') {
    return name.includes('ao racing') || name.includes('rexy') || name.includes('roxy') || name.includes('ske');
  }

  return false;
}
window.matchesProductFilter = matchesProductFilter;
window.productBelongsToCategory = matchesProductFilter;

let catalogCurrentSearch = '';

function stripVietnameseTones(str) {
  if (!str) return '';
  return String(str)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, 'd')
    .toLowerCase()
    .trim();
}
window.stripVietnameseTones = stripVietnameseTones;

const SEARCH_SYNONYMS = {
  'f1': ['formula 1', 'formula-1', 'formula1', 'f1-racing'],
  'formula': ['f1', 'formula 1', 'formula-1'],
  'lbwk': ['liberty walk', 'lbworks', 'lb-works', 'silhouette'],
  'lb': ['liberty walk', 'lbwk'],
  'liberty': ['lbwk', 'liberty walk'],
  'cam': ['orange'],
  'orange': ['cam'],
  'tim': ['viola', 'purple'],
  'viola': ['tim'],
  'hong': ['pink'],
  'pink': ['hong'],
  'xe tai': ['scania', 'hooklift', 'flatbed'],
  'scania': ['xe tai', 'hooklift', 'flatbed'],
  'xanh': ['blue', 'azzurro', 'green'],
  'azzurro': ['xanh', 'blue']
};

function isProductSearchMatch(product, searchQuery) {
  if (!product || !searchQuery) return false;
  const rawQ = String(searchQuery).trim();
  if (!rawQ) return false;

  const cleanQ = stripVietnameseTones(rawQ);
  const qTokens = cleanQ.split(/\s+/).filter(Boolean);
  if (qTokens.length === 0) return false;

  const name = String(product.Name || product.name || '');
  const sku = String(product.Sku || product.sku || '');
  const carNum = String(product.CarNumber || product.carNumber || '');
  const brand = String(product.Brand || product.brand || '');
  const catName = String(product.CategoryName || product.categoryName || (product.category && product.category.name) || '');
  const catSlug = String(product.CategorySlug || product.categorySlug || (product.category && product.category.slug) || '');
  const catId = Number(product.CategoryId || product.categoryId || (product.category && product.category.id) || 0);
  const edition = String(product.EditionNote || product.editionNote || '');
  const desc = String(product.Description || product.description || '');

  const rawHaystack = `${name} ${sku} ${carNum} ${brand} ${catName} ${catSlug} ${edition} ${desc}`.toLowerCase();
  const normHaystack = stripVietnameseTones(rawHaystack);

  const numOnlySku = sku.replace(/\D/g, '').replace(/^0+/, '');
  const numOnlyQuery = cleanQ.replace(/\D/g, '').replace(/^0+/, '');
  if (numOnlyQuery && numOnlySku && (numOnlySku === numOnlyQuery || sku.toLowerCase().includes(cleanQ))) {
    return true;
  }

  return qTokens.every(tok => {
    if (tok === 'f1') {
      if (catId === 2 || catSlug === 'f1-racing' || catName.toLowerCase().includes('formula 1')) return true;
      if (/\bf1\b/i.test(name) || /\bf1\b/i.test(edition) || rawHaystack.includes('f1-racing')) return true;
      return false;
    }
    if (normHaystack.includes(tok) || rawHaystack.includes(tok)) return true;
    const syn = SEARCH_SYNONYMS[tok];
    if (syn) {
      const synList = Array.isArray(syn) ? syn : [syn];
      if (synList.some(s => normHaystack.includes(s) || rawHaystack.includes(s))) return true;
    }
    return false;
  });
}
window.isProductSearchMatch = isProductSearchMatch;

function applySearchToCatalog(query) {
  const q = String(query || '').trim();
  catalogCurrentSearch = q;
  const dropdown = document.getElementById('searchResultsDropdown');
  if (dropdown) dropdown.classList.remove('active');

  const input = document.getElementById('headerSearchInput');
  if (input && q) input.value = q;

  currentFilter = 'all';
  document.querySelectorAll('.filter-pill').forEach(btn => {
    btn.classList.toggle('active', btn.getAttribute('data-filter') === 'all');
  });

  catalogCurrentPage = 1;
  renderProductsGrid();

  const catEl = document.getElementById('catalog') || document.getElementById('mainProductGrid');
  if (catEl) {
    const headerOffset = 90;
    const elementPosition = catEl.getBoundingClientRect().top + window.pageYOffset;
    window.scrollTo({
      top: Math.max(0, elementPosition - headerOffset),
      behavior: 'smooth'
    });
  }
}
window.applySearchToCatalog = applySearchToCatalog;

function clearCatalogSearch() {
  catalogCurrentSearch = '';
  const input = document.getElementById('headerSearchInput');
  if (input) input.value = '';
  catalogCurrentPage = 1;
  renderProductsGrid();
}
window.clearCatalogSearch = clearCatalogSearch;

function submitHeaderSearch() {
  const input = document.getElementById('headerSearchInput');
  if (input && input.value.trim()) {
    applySearchToCatalog(input.value.trim());
  }
}
window.submitHeaderSearch = submitHeaderSearch;

function quickFillSearch(tag) {
  const input = document.getElementById('headerSearchInput');
  if (input) {
    input.value = tag;
    applySearchToCatalog(tag);
  }
}
window.quickFillSearch = quickFillSearch;

function renderProductsGrid() {
  const container = document.getElementById('mainProductGrid');
  if (!container) return;

  let filtered = [...allProducts];

  const isEn = typeof currentSiteLang !== 'undefined' && currentSiteLang === 'en';
  const noticeEl = document.getElementById('catalogSearchNotice');

  // 0. Lọc theo từ khóa tìm kiếm (nếu người dùng đã tìm)
  if (catalogCurrentSearch) {
    filtered = filtered.filter(p => isProductSearchMatch(p, catalogCurrentSearch));
    if (noticeEl) {
      noticeEl.style.display = 'block';
      noticeEl.innerHTML = `
        <div class="search-active-banner">
          <div class="search-active-info">
            <i class="fa-solid fa-magnifying-glass"></i>
            <span>${isEn ? 'Search results for:' : 'Kết quả tìm kiếm cho:'} <strong>"${escapeHtml(catalogCurrentSearch)}"</strong> (${filtered.length} ${isEn ? 'models found' : 'mô hình được tìm thấy'})</span>
          </div>
          <button type="button" class="btn btn-sm btn-outline" onclick="clearCatalogSearch()" style="background:#ffffff; color:#b91c1c; border-color:#fed7aa; font-weight:700;">
            <i class="fa-solid fa-xmark"></i> ${isEn ? 'Clear Search' : 'Xóa tìm kiếm'}
          </button>
        </div>
      `;
    }
  } else {
    if (noticeEl) {
      noticeEl.style.display = 'none';
      noticeEl.innerHTML = '';
    }
  }

  // 1. Lọc theo Danh mục Filter Pill
  filtered = filtered.filter(p => matchesProductFilter(p, currentFilter));

  // 2. Lọc theo Hãng xe (Brand)
  if (currentBrandFilter && currentBrandFilter !== 'all') {
    filtered = filtered.filter(p => p.Brand && p.Brand.toLowerCase().includes(currentBrandFilter.toLowerCase()));
  }

  // 3. Sắp xếp (Sorting)
  if (currentSort === 'price_asc') {
    filtered.sort((a, b) => (a.Price || a.price) - (b.Price || b.price));
  } else if (currentSort === 'price_desc') {
    filtered.sort((a, b) => (b.Price || b.price) - (a.Price || a.price));
  } else if (currentSort === 'name_asc') {
    filtered.sort((a, b) => (a.Name || a.name || '').localeCompare(b.Name || b.name || '', 'vi'));
  } else if (currentSort === 'name_desc') {
    filtered.sort((a, b) => (b.Name || b.name || '').localeCompare(a.Name || a.name || '', 'vi'));
  } else if (currentSort === 'newest') {
    filtered.sort((a, b) => ((b.IsNew || b.isNew || 0) - (a.IsNew || a.isNew || 0)) || ((b.ProductId || b.id) - (a.ProductId || a.id)));
  } else if (currentSort === 'best_selling' || (currentFilter === 'bestseller' && currentSort === 'default')) {
    filtered.sort((a, b) => (getProductRealSoldCount(b) - getProductRealSoldCount(a)) || ((b.ProductId || b.id) - (a.ProductId || a.id)));
  } else {
    filtered.sort((a, b) => {
      const da = a.displayOrder ?? a.DisplayOrder ?? a.display_order;
      const db = b.displayOrder ?? b.DisplayOrder ?? b.display_order;
      const na = (da !== null && da !== undefined && Number.isFinite(Number(da))) ? Number(da) : Number.MAX_SAFE_INTEGER;
      const nb = (db !== null && db !== undefined && Number.isFinite(Number(db))) ? Number(db) : Number.MAX_SAFE_INTEGER;
      if (na !== nb) return na - nb;
      return (Number(a.ProductId || a.id) || 0) - (Number(b.ProductId || b.id) || 0);
    });
  }

  // Cập nhật nhãn bộ lọc trên toolbar
  const filterLabelEl = document.getElementById('currentFilterLabel');
  if (filterLabelEl) {
    const pillBtn = document.querySelector(`.filter-pill[data-filter="${currentFilter}"]`);
    const pillText = pillBtn ? pillBtn.textContent.replace(/\(\d+\)/g, '').trim() : (isEn ? 'All Models' : 'Tất cả');
    const brandText = currentBrandFilter !== 'all' ? ` • ${isEn ? 'Brand' : 'Hãng'}: ${currentBrandFilter}` : '';
    const searchText = catalogCurrentSearch ? ` • ${isEn ? 'Keyword' : 'Tìm'}: "${catalogCurrentSearch}"` : '';
    filterLabelEl.textContent = `${pillText}${brandText}${searchText} (${filtered.length} ${isEn ? 'models' : 'xe'})`;
  }

  const totalItems = filtered.length;
  const totalPages = Math.ceil(totalItems / CATALOG_PER_PAGE) || 1;
  if (catalogCurrentPage > totalPages) catalogCurrentPage = totalPages;
  if (catalogCurrentPage < 1) catalogCurrentPage = 1;

  if (totalItems === 0) {
    if (catalogCurrentSearch) {
      container.innerHTML = `
        <div style="grid-column: 1 / -1; text-align: center; padding: 48px 20px; color: var(--text-secondary, #64748b); background: var(--bg-surface-alt, #f8fafc); border-radius: 14px; border: 1px dashed var(--border-subtle, #cbd5e1);">
          <i class="fa-solid fa-magnifying-glass" style="font-size: 40px; margin-bottom: 14px; opacity: 0.4; color:#e10600;"></i>
          <h4 style="margin: 0 0 8px 0; color: var(--text-primary, #0f172a); font-weight: 700;">${isEn ? 'No models match "' + escapeHtml(catalogCurrentSearch) + '"' : 'Không tìm thấy mô hình xe nào khớp với "' + escapeHtml(catalogCurrentSearch) + '"'}</h4>
          <p style="margin: 0 0 16px 0; font-size: 13px;">${isEn ? 'Try another keyword or click one of the popular models below:' : 'Bạn có thể thử tìm với các từ khóa gợi ý bên dưới hoặc xem lại tất cả mô hình:'}</p>
          <div class="search-quick-tags" style="margin-bottom: 20px; justify-content:center;">
            <span class="search-quick-tag" onclick="quickFillSearch('LBWK')">LB★WORKS</span>
            <span class="search-quick-tag" onclick="quickFillSearch('Rexy')">Rexy #80</span>
            <span class="search-quick-tag" onclick="quickFillSearch('F1 Las Vegas')">F1 Las Vegas</span>
            <span class="search-quick-tag" onclick="quickFillSearch('Scania')">Xe tải Scania</span>
            <span class="search-quick-tag" onclick="quickFillSearch('Lotus 78')">Lotus 78</span>
            <span class="search-quick-tag" onclick="quickFillSearch('Temerario')">Temerario</span>
          </div>
          <button class="btn btn-secondary btn-sm" onclick="clearCatalogSearch()">
            <i class="fa-solid fa-rotate-left"></i> ${isEn ? 'View All Models' : 'Xem tất cả sản phẩm'}
          </button>
        </div>
      `;
    } else {
      container.innerHTML = `
        <div style="grid-column: 1 / -1; text-align: center; padding: 48px 20px; color: var(--text-secondary, #64748b); background: var(--bg-surface-alt, #f8fafc); border-radius: 14px; border: 1px dashed var(--border-subtle, #cbd5e1);">
          <i class="fa-solid fa-car-side" style="font-size: 40px; margin-bottom: 14px; opacity: 0.4;"></i>
          <h4 style="margin: 0 0 8px 0; color: var(--text-primary, #0f172a); font-weight: 700;">${isEn ? 'No diecast models match your current filter' : 'Không có mô hình xe nào phù hợp bộ lọc'}</h4>
          <p style="margin: 0 0 16px 0; font-size: 13px;">${isEn ? 'Try selecting another category or reset your filters.' : 'Hãy thử chọn bộ lọc khác hoặc đặt lại bộ lọc ban đầu.'}</p>
          <button class="btn btn-secondary btn-sm" onclick="currentBrandFilter='all'; currentSort='default'; const selB=document.getElementById('catalogBrandFilter'); if(selB) selB.value='all'; const selS=document.getElementById('catalogSortSelect'); if(selS) selS.value='default'; filterAndScroll(event, 'all');">
            <i class="fa-solid fa-rotate-left"></i> ${isEn ? 'Reset Filters' : 'Đặt lại bộ lọc'}
          </button>
        </div>
      `;
    }
    renderCatalogPagination(0, 1);
    return;
  }

  const startIdx = (catalogCurrentPage - 1) * CATALOG_PER_PAGE;
  const endIdx = startIdx + CATALOG_PER_PAGE;
  const pageItems = filtered.slice(startIdx, endIdx);

  container.innerHTML = pageItems.map((p, idx) => {
    if (!p || typeof p !== 'object') return '';
    try {
      return createProductCardHTML(p, idx);
    } catch (cardErr) {
      console.warn('Skip malformed product card:', cardErr);
      return '';
    }
  }).join('');
  renderCatalogPagination(totalItems, totalPages);
  refreshScrollReveal();
}

function renderCatalogPagination(totalItems, totalPages) {
  const wrap = document.getElementById('catalogPaginationWrap');
  const infoEl = document.getElementById('catalogPaginationInfo');
  const controlsEl = document.getElementById('catalogPaginationControls');
  if (!wrap || !controlsEl) return;

  const isEn = typeof currentSiteLang !== 'undefined' && currentSiteLang === 'en';

  if (totalItems <= CATALOG_PER_PAGE) {
    if (infoEl) {
      infoEl.innerHTML = isEn
        ? `Showing all <strong>${totalItems}</strong> diecast models`
        : `Hiển thị toàn bộ <strong>${totalItems}</strong> mô hình xe`;
    }
    controlsEl.innerHTML = '';
    return;
  }

  const start = (catalogCurrentPage - 1) * CATALOG_PER_PAGE + 1;
  const end = Math.min(catalogCurrentPage * CATALOG_PER_PAGE, totalItems);
  if (infoEl) {
    infoEl.innerHTML = isEn
      ? `Showing <strong>${start} - ${end}</strong> of <strong>${totalItems}</strong> models (Page ${catalogCurrentPage}/${totalPages})`
      : `Hiển thị <strong>${start} - ${end}</strong> trong số <strong>${totalItems}</strong> mô hình xe (Trang ${catalogCurrentPage}/${totalPages})`;
  }

  let html = '';
  // Nút Trước
  html += `
    <button type="button" class="page-btn" ${catalogCurrentPage === 1 ? 'disabled' : ''} onclick="goToCatalogPage(${catalogCurrentPage - 1})">
      <i class="fa-solid fa-chevron-left"></i> ${isEn ? 'Prev' : 'Trước'}
    </button>
  `;

  // Các số trang
  for (let p = 1; p <= totalPages; p++) {
    html += `
      <button type="button" class="page-btn ${p === catalogCurrentPage ? 'active' : ''}" onclick="goToCatalogPage(${p})">
        ${p}
      </button>
    `;
  }

  // Nút Sau
  html += `
    <button type="button" class="page-btn" ${catalogCurrentPage === totalPages ? 'disabled' : ''} onclick="goToCatalogPage(${catalogCurrentPage + 1})">
      ${isEn ? 'Next' : 'Sau'} <i class="fa-solid fa-chevron-right"></i>
    </button>
  `;

  controlsEl.innerHTML = html;
}

function goToCatalogPage(page) {
  startSiteProgressBar();
  catalogCurrentPage = page;
  renderProductsGrid();
  const catalog = document.getElementById('catalog');
  if (catalog) {
    catalog.scrollIntoView({ behavior: 'smooth' });
  }
  setTimeout(() => finishSiteProgressBar(), 180);
}

function renderF1Section() {
  const container = document.getElementById('f1ProductGrid');
  if (!container) return;
  const f1List = allProducts.filter(p => matchesProductFilter(p, 'f1-racing') || p.CategorySlug === 'f1-racing' || p.Name.toLowerCase().includes('f1') || p.Name.toLowerCase().includes('amr24'));
  container.innerHTML = f1List.map((p, idx) => createProductCardHTML(p, idx)).join('');
  refreshScrollReveal();
}

function renderBoxSetsSection() {
  const container = document.getElementById('boxSetsProductGrid');
  if (!container) return;
  const boxList = allProducts.filter(p => matchesProductFilter(p, 'box-sets') || p.CategorySlug === 'box-sets' || p.Name.toLowerCase().includes('box') || p.Name.toLowerCase().includes('combo'));
  container.innerHTML = boxList.map((p, idx) => createProductCardHTML(p, idx)).join('');
  refreshScrollReveal();
}

let appCategories = (typeof window !== 'undefined' && window.api && typeof window.api.getSharedCategories === 'function')
  ? window.api.getSharedCategories()
  : [];

async function loadAppCategories() {
  try {
    const res = await safeFetch('/api/categories');
    if (res && res.success && Array.isArray(res.data) && res.data.length > 0) {
      appCategories = res.data;
    } else if (window.api && typeof window.api.getSharedCategories === 'function') {
      appCategories = window.api.getSharedCategories();
    }
  } catch (e) {
    if (window.api && typeof window.api.getSharedCategories === 'function') {
      appCategories = window.api.getSharedCategories();
    }
  }
  renderDynamicCategoryFilterPills();
}

function renderDynamicCategoryFilterPills() {
  const container = document.querySelector('.filter-tags-wrapper');
  if (!container) return;

  const isEn = typeof currentSiteLang !== 'undefined' && currentSiteLang === 'en';
  const staticPills = [
    { key: 'all', icon: 'fa-solid fa-border-all', label: isEn ? 'All Models' : 'Tất cả mô hình', countId: 'count-all' },
    { key: 'bestseller', icon: 'fa-solid fa-fire', iconColor: '#e10600', label: isEn ? 'Best Sellers' : 'Bán chạy nhất', countId: 'count-bestseller' },
    { key: 'in_stock', icon: 'fa-solid fa-circle-check', iconColor: '#10b981', label: isEn ? 'In Stock' : 'Còn hàng', countId: 'count-in_stock' },
    { key: 'pre_order', icon: 'fa-solid fa-clock', label: isEn ? 'Pre-Order 2026' : 'Pre-Order Đợt Mới', countId: 'count-pre_order' }
  ];

  const enCatNames = {
    'liberty-walk': 'Liberty Walk LBWK',
    'partner': 'Secret Chase Car',
    'f1-racing': 'Formula 1 Series',
    'box-sets': 'Box Sets & Combo',
    'gt-racing': 'AO Racing GT3'
  };

  const dynamicPills = (appCategories && appCategories.length > 0)
    ? appCategories.map(c => {
        const slug = (c.slug || c.Slug || '').toLowerCase();
        let icon = 'fa-solid fa-car-side';
        let iconColor = '';
        if (slug === 'liberty-walk') { icon = 'fa-solid fa-bolt'; }
        else if (slug === 'partner') { icon = 'fa-solid fa-gem'; iconColor = '#f59e0b'; }
        else if (slug === 'f1-racing') { icon = 'fa-solid fa-flag-checkered'; }
        else if (slug === 'box-sets') { icon = 'fa-solid fa-boxes-stacked'; }
        else if (slug === 'gt-racing') { icon = 'fa-solid fa-shield-cat'; }

        return {
          key: slug,
          icon,
          iconColor,
          label: (isEn && enCatNames[slug]) ? enCatNames[slug] : (c.name || c.Name),
          countId: `count-${slug}`
        };
      })
    : [
        { key: 'lbwk', icon: 'fa-solid fa-bolt', label: 'Liberty Walk LBWK', countId: 'count-lbwk' },
        { key: 'chase', icon: 'fa-solid fa-gem', iconColor: '#f59e0b', label: 'Secret Chase Car', countId: 'count-chase' },
        { key: 'f1', icon: 'fa-solid fa-flag-checkered', label: 'Formula 1 Series', countId: 'count-f1' },
        { key: 'box_sets', icon: 'fa-solid fa-boxes-stacked', label: 'Box Sets & Combo', countId: 'count-box_sets' },
        { key: 'ao_racing', icon: 'fa-solid fa-shield-cat', label: 'AO Racing GT3', countId: 'count-ao_racing' }
      ];

  const allPills = [...staticPills, ...dynamicPills];

  container.innerHTML = allPills.map(p => {
    const isActive = (currentFilter === p.key);
    const count = (allProducts || []).filter(prod => matchesProductFilter(prod, p.key)).length;
    const styleAttr = p.iconColor ? `style="color:${p.iconColor};"` : '';
    return `
      <button class="filter-pill ${isActive ? 'active' : ''}" data-filter="${escapeHtml(p.key)}" type="button">
        <i class="${p.icon}" ${styleAttr}></i> <span>${escapeHtml(p.label)}</span> <span class="pill-count" id="${p.countId}">(${count})</span>
      </button>
    `;
  }).join('');

  setupFilterPills();
}

function renderDynamicBrandFilter() {
  const brandSelect = document.getElementById('catalogBrandFilter');
  if (!brandSelect) return;
  const currentVal = brandSelect.value || currentBrandFilter || 'all';
  const isEn = typeof currentSiteLang !== 'undefined' && currentSiteLang === 'en';

  const brandSet = new Set();
  (allProducts || []).forEach(p => {
    const b = (p.Brand || p.brand || '').trim();
    if (b) brandSet.add(b);
  });

  const sortedBrands = Array.from(brandSet).sort((a, b) => a.localeCompare(b, 'vi'));

  let html = `<option value="all" data-i18n="brand_all" ${currentVal === 'all' ? 'selected' : ''}>${isEn ? 'All Brands' : 'Tất cả hãng xe'}</option>`;
  sortedBrands.forEach(b => {
    const isSel = currentVal.toLowerCase() === b.toLowerCase();
    html += `<option value="${escapeHtml(b)}" ${isSel ? 'selected' : ''}>${escapeHtml(b)}</option>`;
  });

  brandSelect.innerHTML = html;
}

function updateFilterCounts() {
  document.querySelectorAll('.filter-pill').forEach(btn => {
    const filterKey = btn.getAttribute('data-filter');
    const badge = btn.querySelector('.pill-count');
    if (badge && filterKey) {
      const count = (allProducts || []).filter(p => matchesProductFilter(p, filterKey)).length;
      badge.textContent = `(${count})`;
    }
  });
}

// =====================================================================
// 7. BỘ LỌC DANH MỤC (FILTER PILLS INTERACTION)
// =====================================================================
function setupFilterPills() {
  const container = document.querySelector('.filter-tags-wrapper');
  if (!container) return;

  if (!container.__hasFilterListener) {
    container.addEventListener('click', (e) => {
      const btn = e.target.closest('.filter-pill');
      if (!btn) return;
      container.querySelectorAll('.filter-pill').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      currentFilter = btn.getAttribute('data-filter') || 'all';
      catalogCurrentPage = 1;
      renderProductsGrid();
    });
    container.__hasFilterListener = true;
  }
}

// =====================================================================
// HERO CAROUSEL CONTROLLER (INTERACTIVE BANNER SLIDER - TỰ ĐỘNG CHUYỂN CÓ TÍNH NĂNG TẠM DỪNG THÔNG MINH)
// =====================================================================
let currentHeroSlideIndex = 0;
let heroSlideTimer = null;
let isHeroSliderHovered = false;
let isHeroSliderPaused = false;
let heroTouchPauseTimeout = null;

let heroAutoplayMs = 6000;
let lastHeroBannerRenderSig = '';
let heroSlideStartedAt = 0;
let heroSlideElapsedMs = 0;

function pauseHeroSlider() {
  if (!isHeroSliderPaused && heroSlideStartedAt > 0 && heroAutoplayMs > 0) {
    heroSlideElapsedMs = Math.min(heroAutoplayMs, heroSlideElapsedMs + Math.max(0, Date.now() - heroSlideStartedAt));
  }
  isHeroSliderPaused = true;
  heroSlideStartedAt = 0;
  if (heroSlideTimer) {
    clearTimeout(heroSlideTimer);
    heroSlideTimer = null;
  }
  const wrap = document.getElementById('heroSliderWrap');
  if (wrap) wrap.classList.add('is-paused');
  const heroSec = document.querySelector('.hero-section');
  if (heroSec) heroSec.classList.add('is-paused');
}
window.pauseHeroSlider = pauseHeroSlider;

function resumeHeroSlider(delay = heroAutoplayMs) {
  isHeroSliderPaused = false;
  const wrap = document.getElementById('heroSliderWrap');
  if (wrap) wrap.classList.remove('is-paused');
  const heroSec = document.querySelector('.hero-section');
  if (heroSec) heroSec.classList.remove('is-paused');
  const effectiveDuration = (typeof delay === 'number' && delay >= 0) ? delay : heroAutoplayMs;
  if (!effectiveDuration || effectiveDuration <= 0) {
    resetHeroSlideTimer(0, false);
    return;
  }
  const remaining = Math.max(180, effectiveDuration - heroSlideElapsedMs);
  resetHeroSlideTimer(remaining, false);
}
window.resumeHeroSlider = resumeHeroSlider;

function restartActiveHeroDotAnimation() {
  const dots = document.querySelectorAll('#heroDotsWrap .hero-dot');
  if (!dots.length) return;
  if (heroDotRafId) {
    cancelAnimationFrame(heroDotRafId);
    heroDotRafId = null;
  }
  dots.forEach((dot, idx) => {
    const isAct = idx === currentHeroSlideIndex;
    dot.classList.remove('active');
    dot.setAttribute('aria-current', isAct ? 'true' : 'false');
  });
  heroDotRafId = requestAnimationFrame(() => {
    heroDotRafId = null;
    dots.forEach((dot, idx) => {
      dot.classList.toggle('active', idx === currentHeroSlideIndex);
    });
  });
}

function resetHeroSlideTimer(delay = heroAutoplayMs, restartFromZero = true) {
  if (heroSlideTimer) {
    clearTimeout(heroSlideTimer);
    heroSlideTimer = null;
  }
  const dotsWrap = document.getElementById('heroDotsWrap');
  if (dotsWrap) {
    if (heroAutoplayMs <= 0) {
      dotsWrap.classList.add('is-autoplay-off');
    } else {
      dotsWrap.classList.remove('is-autoplay-off');
      dotsWrap.style.setProperty('--hero-dot-duration', `${heroAutoplayMs / 1000}s`);
    }
  }
  if (restartFromZero) {
    heroSlideElapsedMs = 0;
  }
  if (!heroAutoplayMs || heroAutoplayMs <= 0 || !delay || delay <= 0) {
    heroSlideStartedAt = 0;
    return;
  }
  // Nếu người dùng đang rê chuột, đang tương tác xe, hoặc popup QuickView đang mở: tuyệt đối dừng không tự chuyển!
  if (isHeroSliderHovered || isHeroSliderPaused) {
    heroSlideStartedAt = 0;
    return;
  }

  const quickViewModal = document.getElementById('quickViewModal');
  if (quickViewModal && quickViewModal.classList.contains('active')) {
    heroSlideStartedAt = 0;
    return;
  }

  heroSlideStartedAt = Date.now();
  heroSlideTimer = setTimeout(() => {
    heroSlideTimer = null;
    heroSlideElapsedMs = 0;
    heroSlideStartedAt = 0;
    if (!isHeroSliderHovered && !isHeroSliderPaused && !document.hidden) {
      const qv = document.getElementById('quickViewModal');
      if (qv && qv.classList.contains('active')) return;
      nextHeroSlide(false);
    }
  }, delay);
}

let heroDotRafId = null;

function goToHeroSlide(index, manual = false) {
  const slides = document.querySelectorAll('.hero-slide');
  if (!slides.length) return;

  const total = slides.length;
  currentHeroSlideIndex = ((index % total) + total) % total;
  heroSlideElapsedMs = 0;

  slides.forEach((sl, idx) => {
    sl.classList.toggle('active', idx === currentHeroSlideIndex);
    sl.setAttribute('aria-hidden', idx === currentHeroSlideIndex ? 'false' : 'true');
  });

  const dotsWrap = document.getElementById('heroDotsWrap');
  if (dotsWrap && heroAutoplayMs > 0) {
    dotsWrap.classList.remove('is-autoplay-off');
    dotsWrap.style.setProperty('--hero-dot-duration', `${heroAutoplayMs / 1000}s`);
  }
  restartActiveHeroDotAnimation();

  if (!isHeroSliderHovered && !isHeroSliderPaused) {
    resetHeroSlideTimer(heroAutoplayMs, true);
  }
}

function heroBannerExecAction(action, value, ev, fallbackPid = 0) {
  if (ev && typeof ev.stopPropagation === 'function') ev.stopPropagation();
  const act = String(action || '').trim();
  const val = String(value || '').trim();
  const parsedVal = parseInt(val, 10);
  const effectivePid = (Number.isInteger(parsedVal) && parsedVal > 0) ? parsedVal : (parseInt(fallbackPid, 10) || 0);
  if (act === 'open_product') {
    if (effectivePid > 0) openQuickView(effectivePid);
  } else if (act === 'buy_product') {
    if (effectivePid > 0) handleCardAction(effectivePid, ev);
  } else if (act === 'filter_tag') {
    if (val) filterAndScroll(ev, val);
  } else if (act === 'scroll_section') {
    scrollToSection(ev, val.replace(/^#/, '') || 'catalog');
  } else if (act === 'url' && val) {
    if (/^https?:\/\//i.test(val)) window.open(val, '_blank', 'noopener,noreferrer');
    else if (val.startsWith('#')) scrollToSection(ev, val.slice(1));
    else window.location.href = val;
  }
}
window.heroBannerExecAction = heroBannerExecAction;
window.openQuickView = openQuickView;
window.handleCardAction = handleCardAction;
window.scrollToSection = scrollToSection;
window.filterAndScroll = filterAndScroll;

function buildHeroBannerLogosParts(logos, posClass) {
  const list = (Array.isArray(logos) ? logos : []).filter(l => l && l.url);
  if (!list.length) return { flowHtml: '', freeHtml: '' };
  const allowedFx = ['float', 'pulse', 'glow', 'tilt'];
  const allowedStyles = ['clean', 'pill', 'glass', 'multiply'];
  const defaultStyleForUrl = (u) => {
    const low = String(u || '').toLowerCase();
    return (/\.(jpe?g)(\?|$)/.test(low) || low.includes('logolbwks15')) ? 'pill' : 'clean';
  };
  const flowItems = [];
  const freeItems = [];
  list.forEach((l, li) => {
    const h = Math.max(16, Math.min(320, parseInt(l.height, 10) || 44));
    const rot = Math.max(-45, Math.min(45, Math.round(Number(l.rot) || 0)));
    const fx = allowedFx.includes(String(l.effect || '')) ? ` hb-fx-${l.effect}` : '';
    const styleKey = allowedStyles.includes(String(l.style || '')) ? String(l.style) : defaultStyleForUrl(l.url);
    const src = resolveStorefrontImageUrl(l.url);
    const hasCoords = l.x !== undefined || l.y !== undefined;
    const isFree = l.mode === 'free' || (l.mode !== 'flow' && hasCoords);
    if (isFree) {
      const x = Math.max(0, Math.min(100, Number.isFinite(Number(l.x)) ? Number(l.x) : Math.min(92, 14 + li * 14)));
      const y = Math.max(0, Math.min(100, Number.isFinite(Number(l.y)) ? Number(l.y) : 16));
      freeItems.push(`<div class="hero-banner-free-logo hb-style-${styleKey}" style="left:${x}%; top:${y}%; --hb-logo-rot:${rot}deg; --hb-logo-h:${h};"><img src="${escapeHtml(src)}" alt="Brand logo" class="hero-banner-logo-img${fx}" style="height:${h}px;" loading="lazy" decoding="async" onerror="this.parentElement.style.display='none'"></div>`);
    } else {
      const rotStyle = rot ? ` transform:rotate(${rot}deg);` : '';
      flowItems.push(`<span class="hero-banner-flow-logo hb-style-${styleKey}" style="--hb-logo-h:${h};"><img src="${escapeHtml(src)}" alt="Brand logo" class="hero-banner-logo-img${fx}" style="height:${h}px;${rotStyle}" loading="lazy" decoding="async" onerror="this.parentElement.style.display='none'"></span>`);
    }
  });
  return {
    flowHtml: flowItems.length ? `<div class="hero-banner-logos pos-${escapeHtml(posClass || 'above_title')}">${flowItems.join('')}</div>` : '',
    freeHtml: freeItems.join('')
  };
}

function detectHeroTrioAccentClass(p) {
  const txt = `${p?.Name || p?.name || ''} ${p?.Sku || p?.sku || ''}`.toLowerCase();
  if (txt.includes('rexy')) return ' trio-card-rexy';
  if (txt.includes('roxy')) return ' trio-card-roxy';
  if (txt.includes('skeleton') || txt.includes('ske')) return ' trio-card-ske';
  return '';
}

function renderDynamicHeroBanners(heroCfg) {
  if (!heroCfg || typeof heroCfg !== 'object') return;
  const wrap = document.getElementById('heroSliderWrap');
  const dotsWrap = document.getElementById('heroDotsWrap');
  const prevBtn = document.getElementById('heroPrevBtn');
  if (!wrap || !dotsWrap) return;

  const rawSec = Number(heroCfg.autoplay_seconds ?? heroCfg.autoplaySeconds);
  const nextAutoMs = Number.isFinite(rawSec) ? Math.max(0, Math.min(60, Math.round(rawSec))) * 1000 : 6000;
  const prevAutoMs = heroAutoplayMs;
  heroAutoplayMs = nextAutoMs;

  const rawSlides = Array.isArray(heroCfg.slides) ? heroCfg.slides : [];
  const activeSlides = rawSlides.filter(s => s && typeof s === 'object' && s.enabled !== false);
  if (!activeSlides.length) {
    if (prevAutoMs !== heroAutoplayMs) restartActiveHeroDotAnimation();
    resetHeroSlideTimer(heroAutoplayMs, true);
    return;
  }

  const prods = Array.isArray(allProducts) ? allProducts : [];
  const findProd = (id, skuHint = '') => {
    const num = parseInt(id, 10);
    if (num > 0) {
      const byId = prods.find(p => Number(p.ProductId || p.id) === num);
      if (byId) return byId;
    }
    const cleanSku = String(skuHint || '').trim().toUpperCase();
    if (cleanSku) {
      const bySku = prods.find(p => String(p.Sku || p.sku || '').trim().toUpperCase() === cleanSku);
      if (bySku) return bySku;
    }
    return null;
  };
  const prodKey = (p) => {
    if (!p) return '0';
    const pr = getProductBoxCardPricing(p);
    return `${p.ProductId || p.id}:${pr.finalPriceBox}:${pr.finalPriceCard}:${pr.discountPercent}:${pr.isBoxAvailable ? 1 : 0}:${pr.isCardAvailable ? 1 : 0}:${p.Status || p.status || ''}:${p.ImageUrl || p.imageUrl || p.image || ''}`;
  };

  const referencedProds = [];
  activeSlides.forEach(s => {
    if (s.type === 'hotspot' && Array.isArray(s.hotspots)) s.hotspots.forEach(h => referencedProds.push(findProd(h.product_id, h.sku)));
    if (s.type === 'spotlight') referencedProds.push(findProd(s.product_id, s.sku));
    if (s.type === 'collection' && Array.isArray(s.product_ids)) s.product_ids.forEach(id => referencedProds.push(findProd(id)));
  });
  const sig = JSON.stringify({
    ms: nextAutoMs,
    slides: activeSlides,
    prods: referencedProds.map(prodKey)
  });
  if (sig === lastHeroBannerRenderSig) {
    if (prevAutoMs !== heroAutoplayMs) {
      restartActiveHeroDotAnimation();
      resetHeroSlideTimer(heroAutoplayMs, true);
    }
    return;
  }
  lastHeroBannerRenderSig = sig;

  const safeIdx = Math.min(currentHeroSlideIndex, activeSlides.length - 1);
  const slidesHtml = activeSlides.map((s, idx) => {
    const actCls = idx === safeIdx ? ' active' : '';
    const ariaHid = idx === safeIdx ? 'false' : 'true';
    const textTheme = ['light', 'dark'].includes(s.text_theme) ? s.text_theme : 'auto';
    const textThemeCls = textTheme === 'light' ? ' is-hero-text-light' : (textTheme === 'dark' ? ' is-hero-text-dark' : '');
    const accentHex = /^#[0-9a-fA-F]{3,8}$/.test(String(s.accent_color || '').trim()) ? String(s.accent_color).trim() : '#e10600';
    const ctaStyle = accentHex !== '#e10600' ? `style="background:${escapeHtml(accentHex)}; border-color:${escapeHtml(accentHex)};"` : '';
    const logoPos = ['above_title', 'top_left', 'top_right', 'showcase_corner'].includes(s.logo_position) ? s.logo_position : (s.type === 'hotspot' ? 'top_left' : 'above_title');
    const logoParts = buildHeroBannerLogosParts(s.logos, logoPos);
    const logosHtml = logoParts.flowHtml;
    const freeLogosHtml = logoParts.freeHtml;
    const logoAboveHtml = logoPos === 'above_title' ? logosHtml : '';
    const logoTopHtml = (logoPos === 'top_left' || logoPos === 'top_right') ? logosHtml : '';
    const logoCornerHtml = logoPos === 'showcase_corner' ? logosHtml : '';

    if (s.type === 'hotspot') {
      const imgSrc = resolveStorefrontImageUrl(s.image_url || 'image/hero-banner.jpg');
      const fit = s.image_fit === 'cover' ? 'cover' : 'contain';
      const scale = Math.max(50, Math.min(130, parseInt(s.image_scale, 10) || 100));
      const hsList = Array.isArray(s.hotspots) ? s.hotspots : [];
      const hsHtml = hsList.map(h => {
        const pid = parseInt(h.product_id, 10) || 0;
        const p = findProd(pid, h.sku);
        const realId = p ? Number(p.ProductId || p.id) : pid;
        if (pid > 0 && prods.length > 0 && !p) return '';
        const x = Math.max(0, Math.min(100, Number(h.x) || 50));
        const y = Math.max(0, Math.min(100, Number(h.y) || 50));
        const sku = p ? String(p.Sku || p.sku || h.sku || '') : String(h.sku || '');
        const brand = p ? String(p.Brand || p.brand || 'MINI GT') : 'MINI GT';
        const title = p ? String(p.Name || p.name || sku) : (sku || 'Xem sản phẩm');
        const pricing = p ? getProductBoxCardPricing(p) : null;
        const priceTxt = pricing ? formatVND(pricing.finalPriceBox) : '';
        const isPre = p && String(p.Status || p.status || '').toLowerCase() === 'pre_order';
        const ctaTxt = isPre ? 'Đặt cọc ➔' : 'Xem xe ➔';
        return `
          <button class="hero-hotspot" type="button" data-sku="${escapeHtml(sku)}" style="left:${x}%; top:${y}%; transform:translate(-50%, -50%);" aria-label="Xem ${escapeHtml(title)}" onclick="event.stopPropagation(); ${realId > 0 ? `openQuickView(${realId})` : ''}">
            <span class="hero-hotspot-plus">+</span>
            <span class="hotspot-tooltip">
              <span class="hs-tag">#${escapeHtml(sku)} • ${escapeHtml(brand.toUpperCase())}</span>
              <span class="hs-title">${escapeHtml(title)}</span>
              <span class="hs-price"><span>${priceTxt}</span> <span class="hs-cta">${ctaTxt}</span></span>
            </span>
          </button>
        `;
      }).join('');
      const mobileChipsHtml = hsList.map(h => {
        const pid = parseInt(h.product_id, 10) || 0;
        const p = findProd(pid, h.sku);
        const realId = p ? Number(p.ProductId || p.id) : pid;
        if (!realId || (pid > 0 && prods.length > 0 && !p)) return '';
        const sku = p ? String(p.Sku || p.sku || h.sku || '') : String(h.sku || `#${realId}`);
        const pricing = p ? getProductBoxCardPricing(p) : null;
        const priceTxt = pricing ? formatVND(pricing.finalPriceBox) : '';
        return `<button type="button" class="hero-mobile-hs-chip" onclick="event.stopPropagation(); openQuickView(${realId})"><strong>#${escapeHtml(sku)}</strong>${priceTxt ? `<span>${priceTxt}</span>` : ''}</button>`;
      }).filter(Boolean).join('');
      const hasValidHs = hsHtml.trim().length > 0;
      const stageClick = (!hasValidHs && s.link_url)
        ? `onclick="heroBannerExecAction('url', '${escapeHtml(s.link_url).replace(/'/g, "\\'")}', event)" style="cursor:pointer; --hero-banner-scale:${(scale / 100).toFixed(2)};"`
        : `style="--hero-banner-scale:${(scale / 100).toFixed(2)};"`;
      return `
        <div class="hero-slide${actCls}" data-slide-index="${idx}" aria-hidden="${ariaHid}">
          ${logoTopHtml || logoAboveHtml}
          ${freeLogosHtml}
          <div class="hero-image-stage hero-dynamic-hotspot-stage" ${stageClick}>
            <img src="${escapeHtml(imgSrc)}" alt="${escapeHtml(s.name || 'Hero Banner')}" class="hero-img-main hero-dynamic-banner-img" style="object-fit:${fit};" ${idx === 0 ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async" onerror="this.onerror=null; this.src='image/hero-banner.jpg';">
            ${hsHtml}
          </div>
          <div class="hero-fleet-mobile-bar">
            <span class="fleet-mobile-badge"><i class="fa-solid fa-flag-checkered"></i> MINI GT SHOWROOM 2026</span>
            <h3 class="fleet-mobile-title">${escapeHtml(s.name && idx > 0 ? s.name : 'HẠM ĐỘI SIÊU XE DIECAST 1:64')}</h3>
            <p class="fleet-mobile-desc">Chạm dấu <strong style="color:var(--color-primary);">(+)</strong> trên ảnh${mobileChipsHtml ? ' hoặc chọn nhanh xe bên dưới' : ''} để xem giá &amp; đặt cọc!</p>
            ${mobileChipsHtml ? `<div class="hero-mobile-hs-chips">${mobileChipsHtml}</div>` : ''}
            <div class="fleet-mobile-actions">
              <button type="button" class="btn btn-sm btn-primary" onclick="scrollToSection(event, 'catalog')">
                <i class="fa-solid fa-bag-shopping"></i> Xem Catalogue
              </button>
              <button type="button" class="btn btn-sm btn-outline" onclick="filterAndScroll(event, 'pre_order')">
                <i class="fa-solid fa-bolt"></i> Pre-Order 2026
              </button>
            </div>
          </div>
        </div>
      `;
    }

    if (s.type === 'spotlight') {
      const p = findProd(s.product_id, s.sku);
      const realId = p ? Number(p.ProductId || p.id) : (parseInt(s.product_id, 10) || 0);
      const bgSrc = resolveStorefrontImageUrl(s.bg_image || 'image/s15_lbwk_live.jpg');
      const bgFit = s.bg_fit === 'contain' ? 'contain' : 'cover';
      const bgPos = s.bg_position || 'center right';
      const ovAlpha = Math.max(0, Math.min(95, Number(s.overlay_opacity ?? 72))) / 100;
      const boxImgRaw = s.product_image || (p ? (p.ImageUrl || p.imageUrl || p.image) : '') || 'image/hero-banner.jpg';
      const cardImgRaw = (p && (p.cardImageUrl || p.CardImageUrl)) || boxImgRaw;
      const boxImgSrc = resolveStorefrontImageUrl(boxImgRaw);
      const cardImgSrc = resolveStorefrontImageUrl(cardImgRaw);
      const activePack = p ? getSelectedPackForProduct(p) : 'box';
      const activeProdSrc = activePack === 'card' ? cardImgSrc : boxImgSrc;
      const pScale = Math.max(60, Math.min(140, parseInt(s.product_scale, 10) || 100));
      const pFit = s.product_fit === 'cover' ? 'cover' : 'contain';
      const styleCls = s.theme_style === 'f1' ? 'hero-slide-f1' : 'hero-slide-lbwk';
      const badgeCls = s.theme_style === 'f1' ? 'hero-f1-badge' : 'hero-lbwk-badge';
      const titleCls = s.theme_style === 'f1' ? 'hero-f1-title' : 'hero-lbwk-title';
      const descCls = s.theme_style === 'f1' ? 'hero-f1-desc' : 'hero-lbwk-desc';
      const pricing = p ? getProductBoxCardPricing(p) : null;
      const sku = p ? String(p.Sku || p.sku || s.sku || '') : String(s.sku || '');
      const discTag = (pricing && pricing.hasDiscount && pricing.discountPercent > 0) ? ` <span style="color:#dc2626; font-weight:800;">(-${pricing.discountPercent}%)</span>` : '';
      const boxDis = (pricing && !pricing.isBoxAvailable) ? 'disabled' : '';
      const cardDis = (pricing && !pricing.isCardAvailable) ? 'disabled' : '';
      const pillsHtml = (p && pricing) ? `
        <div class="hero-pack-preview-pills interactive-hero-switch" role="group">
          <button type="button" class="hero-pack-pill is-box js-hero-box-btn ${activePack === 'box' ? 'active' : ''}" ${boxDis} onclick="switchHeroSlidePack(${realId}, 'box', this, event)">
            <i class="fa-solid fa-cube"></i> <span>Bản Box: <strong>${formatVND(pricing.finalPriceBox)}</strong>${discTag}</span>
          </button>
          <button type="button" class="hero-pack-pill is-card card-ver js-hero-card-btn ${activePack === 'card' ? 'active' : ''}" ${cardDis} onclick="switchHeroSlidePack(${realId}, 'card', this, event)">
            <i class="fa-solid fa-shield-halved"></i> <span>Bản Card: <strong>${formatVND(pricing.finalPriceCard)}</strong></span>
          </button>
        </div>
      ` : '';
      const b1Act = escapeHtml(s.btn1_action || 'buy_product');
      const b1Val = escapeHtml(s.btn1_value || String(realId || '')).replace(/'/g, "\\'");
      const b2Act = escapeHtml(s.btn2_action || 'open_product');
      const b2Val = escapeHtml(s.btn2_value || String(realId || '')).replace(/'/g, "\\'");
      return `
        <div class="hero-slide${actCls}" data-slide-index="${idx}" ${realId > 0 ? `data-spotlight-product-id="${realId}"` : ''} aria-hidden="${ariaHid}">
          <div class="${styleCls}${textThemeCls}" style="background-image:url('${escapeHtml(bgSrc)}'); background-size:${bgFit}; background-position:${escapeHtml(bgPos)}; --hero-overlay-alpha:${ovAlpha.toFixed(2)};">
            <div class="hero-slide-backdrop-overlay hero-dynamic-overlay"></div>
            <div class="hero-banner-stage-box">
              ${logoTopHtml}
              ${freeLogosHtml}
              <div class="hero-lbwk-grid">
                <div class="hero-lbwk-content">
                  ${logoAboveHtml}
                  ${s.badge ? `<div class="${badgeCls}"><i class="fa-solid fa-shield-halved"></i> ${escapeHtml(s.badge)}</div>` : ''}
                  <h2 class="${titleCls}">${escapeHtml(s.title || (p ? (p.Name || p.name) : s.name))}</h2>
                  ${s.desc ? `<p class="${descCls}">${escapeHtml(s.desc)}</p>` : ''}
                  ${pillsHtml}
                  <div class="hero-lbwk-actions">
                    ${s.btn1_label ? `<button type="button" class="btn-hero-red js-hero-buy-btn" data-action="${b1Act}" ${ctaStyle} onclick="heroBannerExecAction('${b1Act}', '${b1Val}', event, ${realId})">${escapeHtml(s.btn1_label)}</button>` : ''}
                    ${s.btn2_label ? `<button type="button" class="btn-hero-white" onclick="heroBannerExecAction('${b2Act}', '${b2Val}', event, ${realId})">${escapeHtml(s.btn2_label)}</button>` : ''}
                  </div>
                </div>
                <div class="hero-lbwk-showcase" ${realId > 0 ? `onclick="openQuickView(${realId})" style="cursor:pointer;"` : ''}>
                  ${logoCornerHtml}
                  <div class="hero-dynamic-prod-frame">
                    <img src="${escapeHtml(activeProdSrc)}" data-box-img="${escapeHtml(boxImgSrc)}" data-card-img="${escapeHtml(cardImgSrc)}" alt="${escapeHtml(s.title || s.name)}" class="hero-lbwk-img hero-dynamic-prod-img js-hero-prod-img" style="object-fit:${pFit}; --hero-prod-scale:${(pScale / 100).toFixed(2)};" loading="lazy" decoding="async" onerror="this.onerror=null; this.src='image/hero-banner.jpg';">
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      `;
    }

    // collection (2-3 xe)
    const bgSrc = resolveStorefrontImageUrl(s.bg_image || 'image/roxy_rexy_minigt.webp');
    const bgFit = s.bg_fit === 'contain' ? 'contain' : 'cover';
    const bgPos = s.bg_position || 'center';
    const ovAlpha = Math.max(0, Math.min(95, Number(s.overlay_opacity ?? 72))) / 100;
    const pScale = Math.max(60, Math.min(140, parseInt(s.product_scale, 10) || 100));
    const pIds = Array.isArray(s.product_ids) ? s.product_ids.slice(0, 3) : [];
    const cardsHtml = pIds.map(id => {
      const p = findProd(id);
      if (!p) return '';
      const pid = Number(p.ProductId || p.id);
      const pricing = getProductBoxCardPricing(p);
      const pImg = resolveStorefrontImageUrl(getProductGalleryImages(p)[0] || p.ImageUrl || p.imageUrl || p.image);
      const pName = p.Name || p.name || '';
      const sku = p.Sku || p.sku || '';
      const accentCls = detectHeroTrioAccentClass(p);
      const discTxt = (pricing.hasDiscount && pricing.discountPercent > 0) ? ` (-${pricing.discountPercent}%)` : '';
      return `
        <div class="hero-trio-card${accentCls}" data-id="${pid}" onclick="event.stopPropagation(); openQuickView(${pid})" title="Xem ${escapeHtml(pName)}">
          <div class="trio-img-wrap" style="overflow:hidden;">
            <img src="${escapeHtml(pImg)}" alt="${escapeHtml(pName)}" class="hero-dynamic-prod-img" style="--hero-prod-scale:${(pScale / 100).toFixed(2)};" loading="lazy" decoding="async" onerror="this.onerror=null; this.src='image/hero-banner.jpg';">
          </div>
          <div class="hero-trio-meta">
            <span class="trio-badge">#${escapeHtml(sku)}</span>
            <strong class="trio-title">${escapeHtml(pName)}</strong>
            <div class="trio-price-row">
              <span class="trio-price ${pricing.hasDiscount ? 'highlight' : ''}">Box ${formatVND(pricing.finalPriceBox)}${discTxt}</span>
              <span class="trio-price-card">Card ${formatVND(pricing.finalPriceCard)}</span>
            </div>
          </div>
        </div>
      `;
    }).join('');
    const b1Act = escapeHtml(s.btn1_action || 'scroll_section');
    const b1Val = escapeHtml(s.btn1_value || 'catalog').replace(/'/g, "\\'");
    const b2Act = escapeHtml(s.btn2_action || 'filter_tag');
    const b2Val = escapeHtml(s.btn2_value || '').replace(/'/g, "\\'");
    const posterHtml = s.poster_image ? `
      <div class="hero-ao-poster-art" onclick="heroBannerExecAction('${b1Act}', '${b1Val}', event)">
        <img src="${escapeHtml(resolveStorefrontImageUrl(s.poster_image))}" alt="${escapeHtml(s.title || s.name)}" class="hero-ao-poster-img" loading="lazy" decoding="async" onerror="this.onerror=null; this.src='image/hero-banner.jpg';">
      </div>
    ` : '';
    const artHtml = s.art_image ? `
      <div class="hero-ao-main-art" onclick="heroBannerExecAction('${b1Act}', '${b1Val}', event)">
        <img src="${escapeHtml(resolveStorefrontImageUrl(s.art_image))}" alt="${escapeHtml(s.title || s.name)}" loading="lazy" decoding="async" onerror="this.onerror=null; this.src='image/hero-banner.jpg';">
      </div>
    ` : '';
    return `
      <div class="hero-slide${actCls}" data-slide-index="${idx}" aria-hidden="${ariaHid}">
        <div class="hero-slide-ao${textThemeCls}" style="background-image:url('${escapeHtml(bgSrc)}'); background-size:${bgFit}; background-position:${escapeHtml(bgPos)}; --hero-overlay-alpha:${ovAlpha.toFixed(2)};">
          <div class="hero-ao-backdrop-overlay hero-dynamic-overlay"></div>
          <div class="hero-banner-stage-box">
            ${logoTopHtml}
            ${freeLogosHtml}
            <div class="hero-lbwk-grid hero-ao-grid">
              <div class="hero-lbwk-content hero-ao-content">
                ${logoAboveHtml}
                ${s.badge ? `<div class="hero-ao-badge"><i class="fa-solid fa-trophy"></i> ${escapeHtml(s.badge)}</div>` : ''}
                <h2 class="hero-ao-title">${escapeHtml(s.title || s.name)}</h2>
                ${s.desc ? `<p class="hero-ao-desc">${escapeHtml(s.desc)}</p>` : ''}
                <div class="hero-lbwk-actions">
                  ${s.btn1_label ? `<button type="button" class="btn-hero-red" ${ctaStyle} onclick="heroBannerExecAction('${b1Act}', '${b1Val}', event)">${escapeHtml(s.btn1_label)}</button>` : ''}
                  ${s.btn2_label ? `<button type="button" class="btn-hero-white" onclick="heroBannerExecAction('${b2Act}', '${b2Val}', event)">${escapeHtml(s.btn2_label)}</button>` : ''}
                </div>
              </div>
              <div class="hero-ao-showcase-split" style="position:relative;${!posterHtml ? ' grid-template-columns:1fr;' : ''}">
                ${logoCornerHtml}
                ${posterHtml}
                <div class="hero-ao-stack">
                  ${artHtml}
                  <div class="hero-trio-showcase">${cardsHtml}</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    `;
  }).join('');

  wrap.querySelectorAll('.hero-slide').forEach(el => el.remove());
  wrap.querySelectorAll('.hero-fleet-mobile-bar').forEach(el => el.remove());
  const tmp = document.createElement('div');
  tmp.innerHTML = slidesHtml;
  const anchor = prevBtn || dotsWrap;
  while (tmp.firstElementChild) {
    wrap.insertBefore(tmp.firstElementChild, anchor);
  }

  dotsWrap.innerHTML = activeSlides.map((_, idx) =>
    `<button type="button" class="hero-dot ${idx === safeIdx ? 'active' : ''}" aria-label="Hiện slide ${idx + 1}" aria-current="${idx === safeIdx ? 'true' : 'false'}" onclick="goToHeroSlide(${idx})"></button>`
  ).join('');

  currentHeroSlideIndex = safeIdx;
  resetHeroSlideTimer(heroAutoplayMs);
}
window.renderDynamicHeroBanners = renderDynamicHeroBanners;

function nextHeroSlide(manual = true) {
  goToHeroSlide(currentHeroSlideIndex + 1, manual);
  if (manual && typeof playHoverBeep === 'function') playHoverBeep(560, 0.03);
}

function prevHeroSlide(manual = true) {
  goToHeroSlide(currentHeroSlideIndex - 1, manual);
  if (manual && typeof playHoverBeep === 'function') playHoverBeep(500, 0.03);
}

function initHeroSlider() {
  const wrap = document.getElementById('heroSliderWrap');
  if (!wrap) return;

  goToHeroSlide(0, false);
  resetHeroSlideTimer();

  const heroSection = document.querySelector('.hero-section') || wrap;

  // 1. Khi người dùng di chuột vào Hero Banner (hoặc bất kỳ điểm chạm Hotspot nào): Tạm dừng ngay lập tức
  heroSection.addEventListener('mouseenter', () => {
    isHeroSliderHovered = true;
    pauseHeroSlider();
  });

  // 2. Khi người dùng rê chuột ra khỏi Hero Banner: Tiếp tục đúng phần thời gian còn lại khớp thanh đỏ
  heroSection.addEventListener('mouseleave', () => {
    isHeroSliderHovered = false;
    resumeHeroSlider();
  });

  // 3. Phím Tab hoặc Focus vào các nút Hotspot (+): Tạm dừng slider để đọc thông tin
  wrap.addEventListener('focusin', (event) => {
    if (event.target.closest('.hero-hotspot') || event.target.closest('.hero-slide')) {
      isHeroSliderHovered = true;
      pauseHeroSlider();
    }
  });

  wrap.addEventListener('focusout', () => {
    isHeroSliderHovered = false;
    resumeHeroSlider();
  });

  // 4. Khi người dùng thao tác trên điện thoại / màn hình cảm ứng:
  wrap.addEventListener('touchstart', () => {
    pauseHeroSlider();
    if (heroTouchPauseTimeout) clearTimeout(heroTouchPauseTimeout);
  }, { passive: true });

  wrap.addEventListener('touchend', () => {
    if (heroTouchPauseTimeout) clearTimeout(heroTouchPauseTimeout);
    // Sau khi chạm xem xe trên điện thoại, tạm dừng 12 giây rồi tiếp tục chạy đúng thời gian cấu hình
    heroTouchPauseTimeout = setTimeout(() => {
      resumeHeroSlider();
    }, 12000);
  }, { passive: true });

  wrap.addEventListener('keydown', (event) => {
    if (event.target.matches('.hero-hotspot') && (event.key === 'Enter' || event.key === ' ')) {
      event.preventDefault();
      event.target.click();
      return;
    }
    if (event.key === 'ArrowRight') nextHeroSlide(true);
    else if (event.key === 'ArrowLeft') prevHeroSlide(true);
  });

  wrap.addEventListener('pointerdown', (event) => {
    if (event.pointerType !== 'touch') return;
    wrap.dataset.touchStartX = String(event.clientX);
  }, { passive: true });

  wrap.addEventListener('pointerup', (event) => {
    if (event.pointerType !== 'touch') return;
    const deltaX = event.clientX - Number(wrap.dataset.touchStartX);
    if (Math.abs(deltaX) > 45) deltaX < 0 ? nextHeroSlide(true) : prevHeroSlide(true);
    delete wrap.dataset.touchStartX;
  }, { passive: true });

  wrap.addEventListener('pointercancel', () => {
    delete wrap.dataset.touchStartX;
  }, { passive: true });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      pauseHeroSlider();
    } else if (!isHeroSliderHovered) {
      resumeHeroSlider();
    }
  });
}

// =====================================================================
// 8. ĐỒNG HỒ ĐẾM NGƯỢC PRE-ORDER (COUNTDOWN TIMER)
// =====================================================================
let countdownTimerId = null;

function setupCountdown() {
  if (countdownTimerId) {
    clearInterval(countdownTimerId);
    countdownTimerId = null;
  }
  let targetDate;
  const rawDl = (storeSettings && storeSettings.preorder_deadline) ? String(storeSettings.preorder_deadline).trim() : 'Tháng 12/2026';
  if (/^\d{4}-\d{2}-\d{2}$/.test(rawDl)) {
    targetDate = new Date(`${rawDl}T23:59:59`).getTime();
  } else if (rawDl.includes('/')) {
    const parts = rawDl.match(/(\d{1,2})\/(\d{4})/);
    if (parts) {
      const month = parseInt(parts[1], 10);
      const year = parseInt(parts[2], 10);
      const lastDay = new Date(year, month, 0).getDate();
      targetDate = new Date(year, month - 1, lastDay, 23, 59, 59).getTime();
    } else {
      targetDate = new Date(2026, 11, 31, 23, 59, 59).getTime();
    }
  } else {
    targetDate = new Date(2026, 11, 31, 23, 59, 59).getTime();
  }

  function update() {
    const now = new Date().getTime();
    const distance = targetDate - now;

    if (distance <= 0) {
      const dEl = document.getElementById('daysVal');
      const hEl = document.getElementById('hoursVal');
      const mEl = document.getElementById('minsVal');
      const sEl = document.getElementById('secsVal');
      if (dEl) dEl.textContent = '00';
      if (hEl) hEl.textContent = '00';
      if (mEl) mEl.textContent = '00';
      if (sEl) sEl.textContent = '00';
      return;
    }

    const days = Math.floor(distance / (1000 * 60 * 60 * 24));
    const hours = Math.floor((distance % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
    const minutes = Math.floor((distance % (1000 * 60 * 60)) / (1000 * 60));
    const seconds = Math.floor((distance % (1000 * 60)) / 1000);

    const pad = n => String(n).padStart(2, '0');

    const dEl = document.getElementById('daysVal');
    const hEl = document.getElementById('hoursVal');
    const mEl = document.getElementById('minsVal');
    const sEl = document.getElementById('secsVal');

    if (dEl) dEl.textContent = pad(days);
    if (hEl) hEl.textContent = pad(hours);
    if (mEl) mEl.textContent = pad(minutes);
    if (sEl) sEl.textContent = pad(seconds);
  }

  update();
  countdownTimerId = setInterval(update, 1000);
}

// =====================================================================
// 9. QUẢN LÝ GIỎ HÀNG & ĐẶT CỌC (CART DRAWER & HIỆU ỨNG BAY VÀO GIỎ)
// =====================================================================
function handleCardAction(productId, event, explicitPackType = null, quantity = 1, openDrawer = true) {
  if (event && event.stopPropagation) {
    event.stopPropagation();
  }

  const safeQty = Math.max(1, parseInt(quantity, 10) || 1);

  // YÊU CẦU BẮT BUỘC: Khách hàng PHẢI đăng nhập hợp lệ (cả User & Token) mới được thêm vào giỏ hàng / mua ngay / đặt cọc
  if (!isCustomerAuthenticated()) {
    pendingPostLoginCartAction = {
      productId,
      quantity: safeQty,
      packType: explicitPackType,
      openDrawer,
      fromChat: false
    };
    const isEn = typeof currentSiteLang !== 'undefined' && currentSiteLang === 'en';
    showToast(isEn ? 'Please sign in to add models to cart or pre-order!' : 'Vui lòng đăng nhập tài khoản để thêm xe vào giỏ hàng / đặt mua!', 'info');
    openAuthModal('login');
    return false;
  }

  const added = addToCart(productId, safeQty, explicitPackType);
  if (!added) return false;

  flyToCart(productId, event);

  // Micro-feedback badge animation
  const targetBadge = document.getElementById('cartBadgeCount');
  if (targetBadge) {
    targetBadge.classList.remove('bump');
    void targetBadge.offsetWidth;
    targetBadge.classList.add('bump');
  }

  // Open cart drawer smoothly after fly animation
  if (openDrawer) {
    setTimeout(() => {
      openCartDrawer();
    }, 380);
  }
  return true;
}

function flyToCart(productId, event) {
  try {
    const cartBtn = document.getElementById('cartBadgeCount') || document.querySelector('.cart-btn');
    if (!cartBtn) return;

    let sourceEl = null;
    if (event && event.currentTarget) {
      const card = event.currentTarget.closest('.product-card');
      if (card) sourceEl = card.querySelector('.card-image');
    }
    if (!sourceEl) return;

    const srcRect = sourceEl.getBoundingClientRect();
    const dstRect = cartBtn.getBoundingClientRect();

    const clone = document.createElement('img');
    clone.src = sourceEl.src;
    clone.className = 'flying-car-clone';
    clone.style.width = '76px';
    clone.style.height = '54px';
    clone.style.left = `${srcRect.left + srcRect.width / 2 - 38}px`;
    clone.style.top = `${srcRect.top + srcRect.height / 2 - 27}px`;
    clone.style.opacity = '1';
    clone.style.transform = 'scale(1) rotate(0deg)';
    document.body.appendChild(clone);

    requestAnimationFrame(() => {
      clone.style.left = `${dstRect.left + dstRect.width / 2 - 16}px`;
      clone.style.top = `${dstRect.top + dstRect.height / 2 - 12}px`;
      clone.style.width = '28px';
      clone.style.height = '20px';
      clone.style.opacity = '0.2';
      clone.style.transform = 'scale(0.35) rotate(12deg)';
    });

    setTimeout(() => {
      clone.remove();
      const wrap = cartBtn.closest('button') || cartBtn;
      wrap.classList.remove('cart-bounce-anim');
      void wrap.offsetWidth;
      wrap.classList.add('cart-bounce-anim');
    }, 720);
  } catch (e) {}
}

function addToCart(productId, quantity = 1, explicitPackType = null) {
  const isEn = typeof currentSiteLang !== 'undefined' && currentSiteLang === 'en';
  if (!isCustomerAuthenticated()) {
    if (!pendingPostLoginCartAction) {
      pendingPostLoginCartAction = {
        productId,
        quantity: Math.max(1, parseInt(quantity, 10) || 1),
        packType: explicitPackType,
        openDrawer: false,
        fromChat: false
      };
    }
    showToast(
      isEn ? 'Please sign in to add models to your cart!' : 'Vui lòng đăng nhập tài khoản trước khi thêm xe vào giỏ hàng!',
      'info'
    );
    openAuthModal('login');
    return false;
  }

  const prod = (allProducts && allProducts.length ? allProducts : FALLBACK_PRODUCTS).find(p => (p.ProductId || p.id || p.productid) == productId);
  if (!prod) {
    showToast(isEn ? 'This model is no longer available!' : 'Mẫu xe này hiện không còn tồn tại trên hệ thống!', 'error');
    return false;
  }

  const stock = typeof prod.Stock === 'number' ? prod.Stock : (typeof prod.stock === 'number' ? prod.stock : 999);
  const pName = prod.Name || prod.name;
  if (stock <= 0) {
    showToast(isEn ? `"${pName}" is currently out of stock!` : `Mẫu xe "${pName}" hiện đã hết hàng!`, 'error');
    return false;
  }

  const pricing = getProductBoxCardPricing(prod);
  const isPreOrder = String(prod.Status || prod.status || '').toLowerCase() === 'pre_order';
  let chosenPack = explicitPackType || getSelectedPackForProduct(prod) || 'box';
  if (pricing.packagingType === 'box_only') chosenPack = 'box';
  if (pricing.packagingType === 'card_only') chosenPack = 'card';

  // Tự động chuyển đổi nếu bản người dùng chọn đã hết hàng nhưng bản còn lại còn hàng
  if (!isPreOrder) {
    if (chosenPack === 'box' && !pricing.isBoxAvailable) {
      if (pricing.isCardAvailable) {
        chosenPack = 'card';
        showToast(isEn ? `"${pName}" (Paper Box) is sold out, automatically switched to Blister Card!` : `Mẫu xe "${pName}" (Bản Box) đã hết hàng, hệ thống tự động chọn Bản Vỉ Card cho bạn!`, 'info');
      } else {
        showToast(isEn ? `"${pName}" is completely sold out!` : `Mẫu xe "${pName}" hiện đã hết hàng cả bản Box và Card!`, 'error');
        return false;
      }
    } else if (chosenPack === 'card' && !pricing.isCardAvailable) {
      if (pricing.isBoxAvailable) {
        chosenPack = 'box';
        showToast(isEn ? `"${pName}" (Blister Card) is sold out, automatically switched to Paper Box!` : `Mẫu xe "${pName}" (Bản Card) đã hết hàng, hệ thống tự động chọn Bản Hộp Box cho bạn!`, 'info');
      } else {
        showToast(isEn ? `"${pName}" is completely sold out!` : `Mẫu xe "${pName}" hiện đã hết hàng cả bản Box và Card!`, 'error');
        return false;
      }
    }
  }

  // ========================================================
  // KHAI BÁO & TÍNH TOÁN GIÁ (KHẮC PHỤC LỖI unitFinalPrice)
  // ========================================================
  const unitFinalPrice = chosenPack === 'card' 
    ? (pricing.finalPriceCard || pricing.priceCard || prod.PriceCard || prod.Price || prod.price || 0)
    : (pricing.finalPriceBox || pricing.priceBox || prod.PriceBox || prod.Price || prod.price || 0);

  const unitOriginalPrice = chosenPack === 'card'
    ? (pricing.priceCard || prod.PriceCard || prod.OldPrice || prod.oldPrice || unitFinalPrice)
    : (pricing.priceBox || prod.PriceBox || prod.OldPrice || prod.oldPrice || unitFinalPrice);

  const existing = cart.find(it => (it.productId == productId || it.id == productId) && (it.packType || 'box') === chosenPack);
  const packInCart = existing ? existing.quantity : 0;
  const maxPackStock = chosenPack === 'card' ? (pricing.stockCard ?? 0) : (pricing.stockBox ?? 0);
  const packLabel = chosenPack === 'card' ? 'Bản Vỉ Card' : 'Bản Hộp Box';

  // Kiểm tra số lượng đặt và tồn kho / suất cọc độc lập cho từng bản Hộp Box và Vỉ Card
  if (isPreOrder && packInCart + quantity > 5) {
    showToast(isEn ? 'Pre-order limit: maximum 5 models per order!' : `Để đảm bảo công bằng cho người sưu tầm, mỗi đơn hàng chỉ được đặt cọc tối đa 5 chiếc cho mẫu "${pName}"!`, 'error');
    return false;
  }

  if (packInCart + quantity > maxPackStock) {
    if (maxPackStock <= 0) {
      showToast(
        isEn 
          ? (isPreOrder ? `Pre-order slots for "${pName}" (${packLabel}) are full!` : `"${pName}" (${packLabel}) is currently sold out!`)
          : (isPreOrder ? `Mẫu xe "${pName}" (${packLabel}) hiện đã hết suất đặt cọc!` : `Mẫu xe "${pName}" (${packLabel}) hiện đã hết hàng trong kho!`),
        'error'
      );
    } else {
      showToast(
        isEn 
          ? (isPreOrder ? `Only ${maxPackStock} pre-order slots available for ${packLabel} (you already have ${packInCart} in cart).` : `Only ${maxPackStock} left in stock for ${packLabel} (you already have ${packInCart} in cart).`)
          : (isPreOrder ? `Rất tiếc! Mẫu "${pName}" (${packLabel}) chỉ còn ${maxPackStock} suất đặt cọc khả dụng (bạn đã có ${packInCart} trong giỏ).` : `Rất tiếc! Mẫu "${pName}" (${packLabel}) chỉ còn ${maxPackStock} xe trong kho (bạn đã có ${packInCart} trong giỏ).`),
        'error'
      );
    }
    return false;
  }

  const totalInCartForProd = cart.filter(it => (it.productId == productId || it.id == productId)).reduce((s, i) => s + i.quantity, 0);
  if (totalInCartForProd + quantity > stock) {
    showToast(
      isEn 
        ? (isPreOrder ? `Total pre-order quota for "${pName}" is ${stock} slots.` : `Total available stock for "${pName}" is ${stock} models.`)
        : (isPreOrder ? `Tổng số suất đặt cọc khả dụng của mẫu xe "${pName}" chỉ còn ${stock} suất (cả Box & Card).` : `Tổng số lượng tồn kho của mẫu xe "${pName}" chỉ còn ${stock} xe (cả Box & Card).`),
      'error'
    );
    return false;
  }

  const depPct = isPreOrder ? Number(prod.DepositPercent || prod.depositPercent || 30) : 0;
  const pDeposit = isPreOrder ? (Math.round((unitFinalPrice * (depPct / 100)) / 1000) * 1000) : 0;
  const expDelivery = isPreOrder ? (prod.ExpectedDelivery || prod.expectedDelivery || null) : null;
  const cardImg = (prod.cardImageUrl || prod.CardImageUrl);
  const galleryImgs = getProductGalleryImages(prod);
  const primaryImg = galleryImgs[0];
  const cartItemImg = (chosenPack === 'card' && cardImg) ? resolveStorefrontImageUrl(cardImg) : primaryImg;

  if (existing) {
    existing.quantity += quantity;
    existing.selected = true;
    existing.price = unitFinalPrice;
    existing.originalPrice = unitOriginalPrice;
    existing.discountPercent = pricing.discountPercent;
    existing.priceBox = pricing.priceBox;
    existing.priceCard = pricing.priceCard;
    existing.finalPriceBox = pricing.finalPriceBox;
    existing.finalPriceCard = pricing.finalPriceCard;
    existing.packagingType = pricing.packagingType;
    existing.depositAmount = pDeposit;
    existing.depositPercent = depPct;
    existing.isPreOrder = isPreOrder;
    existing.expectedDelivery = expDelivery;
    existing.imageUrl = cartItemImg;
  } else {
    cart.push({
      productId: prod.ProductId || prod.id || prod.productid,
      packType: chosenPack,
      packagingType: pricing.packagingType,
      name: pName,
      sku: prod.Sku || prod.sku,
      price: unitFinalPrice,
      originalPrice: unitOriginalPrice,
      discountPercent: pricing.discountPercent,
      priceBox: pricing.priceBox,
      priceCard: pricing.priceCard,
      finalPriceBox: pricing.finalPriceBox,
      finalPriceCard: pricing.finalPriceCard,
      depositAmount: pDeposit,
      depositPercent: depPct,
      expectedDelivery: expDelivery,
      imageUrl: cartItemImg,
      isPreOrder: isPreOrder,
      quantity: quantity,
      selected: true
    });
  }

  saveCart();
  renderCartDrawer();
  const packName = chosenPack === 'card' ? 'Bản Card Blister' : 'Bản Hộp Box';
  showToast(isEn ? `Added ${quantity}x "${pName}" (${chosenPack.toUpperCase()}) to cart!` : `Đã thêm ${quantity > 1 ? quantity + ' xe ' : ''}"${pName}" (${packName}) vào giỏ!`, 'success');
  return true;
}

function switchCartItemPackaging(productId, currentPack, newPack) {
  const targetPack = newPack === 'card' ? 'card' : 'box';
  const curPack = currentPack || 'box';
  if (curPack === targetPack) return;

  const idx = cart.findIndex(i => i.productId == productId && (i.packType || 'box') === curPack);
  if (idx === -1) return;

  const item = cart[idx];
  const prod = (allProducts && allProducts.length ? allProducts : FALLBACK_PRODUCTS).find(p => (p.ProductId || p.id) == productId);
  const pricing = prod ? getProductBoxCardPricing(prod) : {
    packagingType: item.packagingType || 'both',
    discountPercent: item.discountPercent || 0,
    priceBox: item.priceBox || item.price || 350000,
    priceCard: item.priceCard || ((item.price || 350000) + 60000),
    finalPriceBox: item.finalPriceBox || item.price || 350000,
    finalPriceCard: item.finalPriceCard || ((item.price || 350000) + 60000)
  };

  if (pricing.packagingType === 'box_only' && targetPack === 'card') return;
  if (pricing.packagingType === 'card_only' && targetPack === 'box') return;

  const isPreOrder = prod ? String(prod.Status || prod.status || '').toLowerCase() === 'pre_order' : false;
  const targetStock = targetPack === 'card' ? (pricing.stockCard ?? 0) : (pricing.stockBox ?? 0);
  const targetPackLabel = targetPack === 'card' ? 'Bản Vỉ Card' : 'Bản Hộp Box';
  const existingTarget = cart.find((i, k) => k !== idx && i.productId == productId && (i.packType || 'box') === targetPack);
  const totalTargetQty = (existingTarget ? existingTarget.quantity : 0) + item.quantity;

  if (!isPreOrder && totalTargetQty > targetStock) {
    showToast(`Không thể chuyển! ${targetPackLabel} chỉ còn ${targetStock} xe trong kho.`, 'error');
    return;
  }

  const newUnitFinal = targetPack === 'card' ? pricing.finalPriceCard : pricing.finalPriceBox;
  const newUnitOrig = targetPack === 'card' ? pricing.priceCard : pricing.priceBox;
  const newDeposit = Math.round(newUnitFinal * (storeSettings.deposit_rate || 0.3));

  const cardImg = prod ? (prod.cardImageUrl || prod.CardImageUrl) : null;
  const gallery = prod ? getProductGalleryImages(prod) : [];
  const targetImg = (targetPack === 'card' && cardImg) ? resolveStorefrontImageUrl(cardImg) : (gallery[0] || item.imageUrl);

  // Kiểm tra nếu đã có dòng cùng sản phẩm + targetPack thì gộp số lượng
  const duplicateIdx = cart.findIndex((i, k) => k !== idx && i.productId == productId && (i.packType || 'box') === targetPack);
  if (duplicateIdx !== -1) {
    cart[duplicateIdx].quantity += item.quantity;
    cart[duplicateIdx].price = newUnitFinal;
    cart[duplicateIdx].originalPrice = newUnitOrig;
    cart[duplicateIdx].depositAmount = newDeposit;
    if (targetImg) cart[duplicateIdx].imageUrl = targetImg;
    cart.splice(idx, 1);
  } else {
    item.packType = targetPack;
    item.price = newUnitFinal;
    item.originalPrice = newUnitOrig;
    item.discountPercent = pricing.discountPercent;
    item.priceBox = pricing.priceBox;
    item.priceCard = pricing.priceCard;
    item.finalPriceBox = pricing.finalPriceBox;
    item.finalPriceCard = pricing.finalPriceCard;
    item.depositAmount = newDeposit;
    if (targetImg) item.imageUrl = targetImg;
  }

  selectedCardPackaging[productId] = targetPack;
  saveCart();
  renderCartDrawer();
  if (document.getElementById('checkoutModal')?.classList.contains('active')) {
    renderCheckoutStep1();
    if (typeof renderCheckoutStep3 === 'function') renderCheckoutStep3();
  }
}
window.switchCartItemPackaging = switchCartItemPackaging;

function saveCart(skipCloud = false) {
  localStorage.setItem('minigt_cart', JSON.stringify(cart));
  if (currentUser) {
    const uKey = currentUser.userId || currentUser.id || currentUser.email;
    if (uKey) {
      try { localStorage.setItem('minigt_cart_user_' + uKey, JSON.stringify(cart)); } catch (_) {}
    }
  }
  updateCartBadge();
  if (!skipCloud) {
    if (!isApplyingCloudState) lastLocalCartEditAt = Date.now();
    scheduleCloudAccountStateSync(280);
  }
}

function updateCartBadge() {
  const count = cart.reduce((acc, it) => acc + it.quantity, 0);
  const badge = document.getElementById('cartBadgeCount');
  const dockBadge = document.getElementById('dockCartBadge');
  const mobBadge = document.getElementById('mobCartBadgeCount');

  if (badge) {
    badge.textContent = count;
    badge.classList.remove('bump');
    void badge.offsetWidth;
    if (count > 0) {
      badge.classList.add('bump');
    }
  }

  if (dockBadge) {
    dockBadge.textContent = count;
    dockBadge.classList.remove('bump');
    void dockBadge.offsetWidth;
    if (count > 0) {
      dockBadge.classList.add('bump');
    }
  }

  if (mobBadge) {
    mobBadge.textContent = count;
  }
}

function changeCartQty(productId, delta, packType = null) {
  const it = cart.find(i => i.productId == productId && (!packType || (i.packType || 'box') === packType));
  if (!it) return;

  if (delta > 0) {
    const prod = (allProducts && allProducts.length ? allProducts : FALLBACK_PRODUCTS).find(p => (p.ProductId || p.id) == productId);
    if (prod) {
      const isPreOrder = String(prod.Status || prod.status || '').toLowerCase() === 'pre_order';
      const pricing = getProductBoxCardPricing(prod);
      const itemPack = it.packType || 'box';
      const maxPackStock = itemPack === 'card' ? (pricing.stockCard ?? 0) : (pricing.stockBox ?? 0);
      const packLabel = itemPack === 'card' ? 'Bản Vỉ Card' : 'Bản Hộp Box';

      if (isPreOrder && it.quantity + delta > 5) {
        showToast('Để đảm bảo quyền lợi sưu tầm công bằng, mỗi đơn chỉ được đặt cọc tối đa 5 xe cho mẫu này!', 'error');
        return;
      }

      if (it.quantity + delta > maxPackStock) {
        showToast(
          isPreOrder 
            ? `Mẫu này chỉ còn ${maxPackStock} suất đặt cọc (${packLabel}).` 
            : `Mẫu này chỉ còn ${maxPackStock} xe (${packLabel}) trong kho.`, 
          'error'
        );
        return;
      }

      const totalStock = typeof prod.Stock === 'number' ? prod.Stock : (typeof prod.stock === 'number' ? prod.stock : 999);
      const totalInCart = cart.filter(i => i.productId == productId).reduce((s, x) => s + x.quantity, 0);
      if (totalInCart + delta > totalStock) {
        showToast(
          isPreOrder 
            ? `Tổng số suất đặt cọc tối đa cho mẫu xe này là ${totalStock} suất.` 
            : `Tổng số lượng có thể đặt tối đa cho mẫu xe này là ${totalStock} xe.`, 
          'error'
        );
        return;
      }
    }
  }

  it.quantity += delta;
  if (it.quantity <= 0) {
    cart = cart.filter(i => !(i.productId == productId && (i.packType || 'box') === (it.packType || 'box')));
  }
  saveCart();
  renderCartDrawer();
}

function removeCartItem(productId, packType = null) {
  if (packType) {
    cart = cart.filter(i => !(i.productId == productId && (i.packType || 'box') === packType));
  } else {
    cart = cart.filter(i => i.productId != productId);
  }
  saveCart();
  renderCartDrawer();
  if (document.getElementById('checkoutModal')?.classList.contains('active')) {
    renderCheckoutStep1();
  }
}

async function clearCart() {
  if (!cart.length) return;
  const { confirmed } = await showStoreConfirm({
    title: 'Xóa toàn bộ giỏ hàng?',
    message: `Bạn có chắc chắn muốn xóa toàn bộ <strong>${cart.length} dòng sản phẩm</strong> trong giỏ hàng không?`,
    type: 'danger',
    confirmText: 'Xóa giỏ hàng',
    cancelText: 'Giữ lại'
  });
  if (!confirmed) return;
  cart = [];
  saveCart();
  renderCartDrawer();
  showToast('Đã xóa tất cả sản phẩm khỏi giỏ hàng', 'info');
}

function toggleCartItemSelection(productId, packType, isChecked) {
  const targetPack = packType || 'box';
  const item = cart.find(i => (i.productId == productId || i.id == productId) && (i.packType || 'box') === targetPack);
  if (item) {
    item.selected = Boolean(isChecked);
    saveCart();
    renderCartDrawer();
  }
}
window.toggleCartItemSelection = toggleCartItemSelection;

function toggleAllCartSelection(selectAll) {
  cart.forEach(it => {
    it.selected = Boolean(selectAll);
  });
  saveCart();
  renderCartDrawer();
}
window.toggleAllCartSelection = toggleAllCartSelection;

async function removeSelectedCartItems() {
  const selected = cart.filter(it => it.selected !== false);
  if (!selected.length) return;
  const { confirmed } = await showStoreConfirm({
    title: 'Xóa các mẫu đã chọn?',
    message: `Bạn có chắc chắn muốn xóa <strong>${selected.length} mẫu xe đã chọn</strong> khỏi giỏ hàng không?`,
    type: 'danger',
    confirmText: 'Xóa đã chọn',
    cancelText: 'Giữ lại'
  });
  if (!confirmed) return;
  cart = cart.filter(it => it.selected === false);
  saveCart();
  renderCartDrawer();
  showToast(`Đã xóa ${selected.length} mẫu đã chọn khỏi giỏ hàng`, 'info');
}
window.removeSelectedCartItems = removeSelectedCartItems;

function renderCartDrawer() {
  const itemsContainer = document.getElementById('cartDrawerItems');
  const totalAmountEl = document.getElementById('cartTotalAmount');
  const depositAmountEl = document.getElementById('cartDepositAmount');
  const remainingAmountEl = document.getElementById('cartRemainingAmount');
  const savingsRowEl = document.getElementById('cartSavingsRow');
  const savingsAmountEl = document.getElementById('cartSavingsAmount');
  const headerCountPill = document.getElementById('cartHeaderCountPill');
  if (!itemsContainer) return;

  const isEn = typeof currentSiteLang !== 'undefined' && currentSiteLang === 'en';
  const totalQty = cart.reduce((acc, it) => acc + (it.quantity || 1), 0);
  if (headerCountPill) headerCountPill.textContent = totalQty;

  if (cart.length === 0) {
    itemsContainer.innerHTML = `
      <div class="cart-empty-state">
        <p style="font-size: 38px; margin-bottom: 10px; color:#cbd5e1;"><i class="fa-solid fa-cart-shopping"></i></p>
        <strong style="font-size:15px; color:#0f172a; display:block; margin-bottom:4px;">${isEn ? 'Your cart is empty' : 'Giỏ hàng của bạn đang trống'}</strong>
        <p style="font-size: 12px; margin: 0; color:#64748b;">${isEn ? 'Explore 1:64 Box & Blister Card models now!' : 'Khám phá các mẫu MINI GT 1:64 (Box & Card) ngay!'}</p>
      </div>
    `;
    if (totalAmountEl) totalAmountEl.textContent = '0đ';
    if (depositAmountEl) depositAmountEl.textContent = '0đ';
    if (remainingAmountEl) remainingAmountEl.textContent = '0đ';
    if (savingsRowEl) savingsRowEl.style.display = 'none';
    const checkoutBtn = document.querySelector('.btn-checkout-drawer');
    if (checkoutBtn) {
      const span = checkoutBtn.querySelector('span');
      if (span) span.textContent = isEn ? 'Cart is empty (0đ)' : 'Giỏ hàng trống (0đ)';
      checkoutBtn.style.opacity = '0.5';
      checkoutBtn.style.pointerEvents = 'none';
    }
    return;
  }

  // TÍNH TOÁN DỰA TRÊN SẢN PHẨM ĐƯỢC CHỌN (SELECTED)
  const selectedItems = cart.filter(it => it.selected !== false);
  const selectedCount = selectedItems.length;
  const selectedQty = selectedItems.reduce((acc, it) => acc + (it.quantity || 1), 0);
  const isAllSelected = cart.length > 0 && selectedCount === cart.length;
  const isPartialSelected = selectedCount > 0 && selectedCount < cart.length;
  const isNoneSelected = selectedCount === 0;

  let total = 0;
  let totalDeposit = 0;
  let totalSaved = 0;

  const headerHtml = `
    <div class="cart-drawer-toolbar">
      <label class="cart-select-all-label">
        <input type="checkbox" class="cart-select-checkbox" ${isAllSelected ? 'checked' : ''} onchange="toggleAllCartSelection(this.checked)">
        <span>${isEn ? `Select all (${selectedCount}/${cart.length} • ${selectedQty} pcs)` : `Chọn tất cả (${selectedCount}/${cart.length} mẫu • ${selectedQty} xe)`}</span>
      </label>
      <div class="cart-toolbar-actions">
        ${isPartialSelected ? `
          <button type="button" class="cart-toolbar-btn is-muted" onclick="removeSelectedCartItems()" title="Xóa các mẫu đang chọn">
            <i class="fa-regular fa-trash-can"></i> ${isEn ? 'Remove selected' : 'Xóa đã chọn'}
          </button>
          <span class="cart-toolbar-sep">|</span>
        ` : ''}
        <button type="button" class="cart-toolbar-btn is-danger" onclick="clearCart()" title="Xóa toàn bộ giỏ hàng">
          <i class="fa-solid fa-trash-can"></i> ${isEn ? 'Clear all' : 'Xóa hết'}
        </button>
      </div>
    </div>
  `;

  const itemsHtml = cart.map(it => {
    const isSelected = it.selected !== false;
    const prod = (allProducts && allProducts.length ? allProducts : FALLBACK_PRODUCTS).find(p => (p.ProductId || p.id) == it.productId);
    const pricing = prod ? getProductBoxCardPricing(prod) : {
      packagingType: it.packagingType || 'both',
      discountPercent: it.discountPercent || 0,
      priceBox: it.priceBox || it.price || 350000,
      priceCard: it.priceCard || ((it.price || 350000) + 60000),
      finalPriceBox: it.finalPriceBox || it.price || 350000,
      finalPriceCard: it.finalPriceCard || ((it.price || 350000) + 60000),
      stockBox: 99,
      stockCard: 99
    };
    const pack = it.packType || 'box';
    const unitPrice = pack === 'card' ? pricing.finalPriceCard : pricing.finalPriceBox;
    const origPrice = pack === 'card' ? pricing.priceCard : pricing.priceBox;
    it.price = unitPrice;

    const isPreOrder = Boolean(it.isPreOrder || (prod && String(prod.Status || prod.status || '').toLowerCase() === 'pre_order'));
    it.isPreOrder = isPreOrder;
    it.depositAmount = isPreOrder ? Math.round(unitPrice * 0.3) : 0;

    if (isSelected) {
      total += unitPrice * it.quantity;
      if (origPrice > unitPrice) {
        totalSaved += (origPrice - unitPrice) * it.quantity;
      }
      if (isPreOrder) {
        totalDeposit += it.depositAmount * it.quantity;
      }
    }

    const packStock = pack === 'card' ? (pricing.stockCard ?? 0) : (pricing.stockBox ?? 0);
    const totalProdStock = prod ? (typeof prod.Stock === 'number' ? prod.Stock : (typeof prod.stock === 'number' ? prod.stock : packStock)) : packStock;
    const maxAllowedQty = isPreOrder ? Math.min(5, packStock || 5) : Math.max(0, Math.min(packStock, totalProdStock));
    const atStockLimit = maxAllowedQty > 0 && it.quantity >= maxAllowedQty;

    const boxDisabled = pricing.packagingType === 'card_only' || (!isPreOrder && (pricing.stockBox ?? 0) <= 0);
    const cardDisabled = pricing.packagingType === 'box_only' || (!isPreOrder && (pricing.stockCard ?? 0) <= 0);

    // Luôn ưu tiên ảnh đúng theo quy cách đang chọn (Card -> CardImageUrl, Box -> ảnh Box đầu tiên)
    const cardImg = prod ? (prod.cardImageUrl || prod.CardImageUrl) : null;
    const boxGallery = prod ? getProductGalleryImages(prod) : [];
    const boxImg = boxGallery[0] || (prod ? (prod.ImageUrl || prod.image) : null);
    let itemImg = '';
    if (pack === 'card' && cardImg) {
      itemImg = resolveStorefrontImageUrl(cardImg);
    } else if (pack === 'box' && boxImg) {
      itemImg = resolveStorefrontImageUrl(boxImg);
    } else if (it.imageUrl) {
      itemImg = resolveStorefrontImageUrl(it.imageUrl);
    } else {
      itemImg = resolveStorefrontImageUrl(boxImg || 'image/hero-banner.jpg');
    }
    if (itemImg.includes('amr24.webp')) itemImg = 'image/aston-amr24-alonso.png';
    else if (itemImg.includes('f1.webp')) itemImg = 'image/aston-amr24-stroll.png';
    else if (itemImg.includes('huracan.webp')) itemImg = 'image/lambo-sterrato-set.png';
    else if (itemImg.includes('lambo.webp')) itemImg = 'image/Minigt_Lambo_GT3.jpg';

    const isShowingCardImg = pack === 'card' && Boolean(cardImg);
    const lineTotal = unitPrice * it.quantity;

    return `
      <div class="cart-item ${!isSelected ? 'is-unselected' : ''}" data-id="${it.productId}" data-pack="${pack}">
        <div class="cart-item-select-wrap">
          <input type="checkbox" class="cart-select-checkbox" ${isSelected ? 'checked' : ''} onchange="toggleCartItemSelection(${it.productId}, '${pack}', this.checked)" title="Chọn/Bỏ chọn mẫu này để thanh toán">
        </div>
        <div class="cart-item-thumb-box ${isShowingCardImg ? 'is-card-img' : ''}" onclick="closeCartDrawer(); openQuickView(${it.productId})" title="Xem nhanh chi tiết mẫu xe">
          <img class="cart-item-thumb" src="${escapeHtml(itemImg)}" alt="${escapeHtml(it.name)}" loading="lazy" onerror="this.onerror=null; this.src='image/hero-banner.jpg';">
        </div>
        <div class="cart-item-details">
          <div class="cart-item-meta-top">
            <span class="cart-item-sku">#${escapeHtml(it.sku || (prod && prod.Sku) || 'MGT')}</span>
            <span class="pack-badge ${pack === 'card' ? 'pack-card' : 'pack-box'}">${pack === 'card' ? '<i class="fa-solid fa-shield-halved"></i> VỈ CARD' : '<i class="fa-solid fa-cube"></i> HỘP BOX'}</span>
            <span class="cart-item-tag ${isPreOrder ? 'is-preorder' : 'is-instock'}">
              ${isPreOrder ? (isEn ? 'Pre-Order' : 'Cọc Trước') : (isEn ? `Stock: ${packStock}` : `Còn ${packStock}`)}
            </span>
          </div>
          <h4 class="cart-item-title is-clickable" title="${escapeHtml(it.name)}" onclick="closeCartDrawer(); openQuickView(${it.productId})">${escapeHtml(it.name)}</h4>
          <div class="cart-pack-switch" role="group" aria-label="Đổi Box / Card">
            <button type="button" class="cart-pack-btn is-box ${pack === 'box' ? 'active' : ''}" ${boxDisabled ? `disabled title="${pricing.packagingType === 'card_only' ? 'Chỉ có bản Card' : 'Hết hàng Bản Box'}"` : ''} onclick="switchCartItemPackaging(${it.productId}, '${pack}', 'box')">
              <i class="fa-solid fa-cube"></i> Box (${formatVND(pricing.finalPriceBox)}) ${pack === 'box' ? '<i class="fa-solid fa-check" style="font-size:10px; margin-left:2px;"></i>' : ''}
            </button>
            <button type="button" class="cart-pack-btn is-card ${pack === 'card' ? 'active' : ''}" ${cardDisabled ? `disabled title="${pricing.packagingType === 'box_only' ? 'Chỉ có bản Box' : 'Hết hàng Bản Card'}"` : ''} onclick="switchCartItemPackaging(${it.productId}, '${pack}', 'card')">
              <i class="fa-solid fa-shield-halved"></i> Card (${formatVND(pricing.finalPriceCard)}) ${pack === 'card' ? '<i class="fa-solid fa-check" style="font-size:10px; margin-left:2px;"></i>' : ''}
            </button>
          </div>
          <div class="cart-item-price-row">
            <div class="cart-item-price">
              ${formatVND(unitPrice)}
              ${pricing.discountPercent > 0 && origPrice > unitPrice ? `<span class="old-p">${formatVND(origPrice)}</span> <span class="cart-discount-pill">-${pricing.discountPercent}%</span>` : ''}
            </div>
            ${isPreOrder
              ? `<span class="cart-deposit-hint">${isEn ? 'Deposit 30%:' : 'Cọc 30%:'} ${formatVND(it.depositAmount * it.quantity)}</span>`
              : `<span class="cart-deposit-hint is-stock-ok"><i class="fa-solid fa-circle-check"></i> ${isEn ? 'Ready to ship' : 'Sẵn kho giao ngay'}</span>`
            }
          </div>
          <div class="cart-item-actions">
            <div class="cart-stepper">
              <button type="button" aria-label="Giảm" onclick="changeCartQty(${it.productId}, -1, '${pack}')">-</button>
              <span>${it.quantity}</span>
              <button type="button" aria-label="Tăng" ${atStockLimit ? `disabled title="${isPreOrder ? 'Tối đa 5 suất Pre-Order / đơn' : `Tối đa ${maxAllowedQty} xe có sẵn`}"` : ''} onclick="changeCartQty(${it.productId}, 1, '${pack}')">+</button>
            </div>
            ${it.quantity > 1 ? `<span class="cart-item-line-total">${isEn ? 'Subtotal:' : 'Thành tiền:'} <strong>${formatVND(lineTotal)}</strong></span>` : ''}
            <button type="button" class="cart-item-remove-btn" title="Xóa mẫu này" onclick="removeCartItem(${it.productId}, '${pack}')">
              <i class="fa-regular fa-trash-can"></i> ${isEn ? 'Remove' : 'Xóa'}
            </button>
          </div>
        </div>
      </div>
    `;
  }).join('');

  itemsContainer.innerHTML = headerHtml + itemsHtml;

  const hasAnyPreOrder = selectedItems.some(it => {
    const prod = (allProducts && allProducts.length ? allProducts : FALLBACK_PRODUCTS).find(p => (p.ProductId || p.id) == it.productId);
    return it.isPreOrder || (prod && String(prod.Status || prod.status || '').toLowerCase() === 'pre_order');
  });

  const isCodEligible = typeof isCustomerCodEligible === 'function' ? isCustomerCodEligible() : false;
  const deliveredSpent = typeof getCustomerDeliveredSpent === 'function' ? getCustomerDeliveredSpent() : 0;
  const isVip4Plus = isCodEligible || deliveredSpent > 1000000;

  // Cập nhật tiêu đề drawer theo loại hàng (Pre-Order vs Sẵn kho)
  const drawerTitleEl = document.querySelector('.cart-drawer-title-row h3');
  if (drawerTitleEl) {
    drawerTitleEl.textContent = hasAnyPreOrder
      ? (isEn ? 'Pre-Order Cart (Deposit)' : 'Giỏ Đặt Cọc Mô Hình (Pre-Order)')
      : (isEn ? 'Shopping Cart (In Stock)' : 'Giỏ Hàng Mua Sắm (Hàng Có Sẵn)');
  }

  const totalRemaining = Math.max(0, total - totalDeposit);
  if (totalAmountEl) totalAmountEl.textContent = formatVND(total);
  if (depositAmountEl) depositAmountEl.textContent = formatVND(totalDeposit);
  if (remainingAmountEl) remainingAmountEl.textContent = formatVND(totalRemaining);

  if (savingsRowEl && savingsAmountEl) {
    if (totalSaved > 0) {
      savingsRowEl.style.display = 'flex';
      savingsAmountEl.textContent = '-' + formatVND(totalSaved);
    } else {
      savingsRowEl.style.display = 'none';
    }
  }

  const depositRow = document.querySelector('.cart-summary-row.highlight-deposit');
  const remainingRow = document.querySelector('.cart-summary-row.remaining-row');

  if (!hasAnyPreOrder) {
    if (depositRow) {
      depositRow.style.display = 'flex';
      depositRow.classList.add('is-instock-mode');
      depositRow.innerHTML = `
        <span class="summary-label"><i class="fa-solid fa-qrcode"></i> ${isEn ? 'Payment:' : 'Thanh toán:'}</span>
        <span class="summary-val deposit-val" style="font-size:12px; font-weight:800;">${isVip4Plus ? 'PayOS VietQR 24/7 • Hỗ trợ COD 100% (VIP)' : 'PayOS VietQR 24/7 (Full 100% / Cọc 30%)'}</span>
      `;
    }
    if (remainingRow) {
      remainingRow.style.display = 'none';
    }
  } else {
    if (depositRow) {
      depositRow.style.display = 'flex';
      depositRow.classList.remove('is-instock-mode');
      depositRow.innerHTML = `
        <span class="summary-label"><i class="fa-solid fa-shield-halved"></i> ${isEn ? 'Deposit (30%):' : 'Tiền cọc giữ mẫu (30%):'}</span>
        <span class="summary-val deposit-val" id="cartDepositAmount">${formatVND(totalDeposit)}</span>
      `;
    }
    if (remainingRow) {
      remainingRow.style.display = 'flex';
      remainingRow.innerHTML = `
        <span class="summary-label"><i class="fa-solid fa-hand-holding-dollar"></i> ${isEn ? 'Remaining (70%):' : 'Còn lại khi nhận xe (70%):'}</span>
        <span class="summary-val" id="cartRemainingAmount">${formatVND(totalRemaining)}</span>
      `;
    }
  }

  const checkoutBtn = document.querySelector('.btn-checkout-drawer');
  if (checkoutBtn) {
    const span = checkoutBtn.querySelector('span');
    checkoutBtn.style.pointerEvents = 'auto';
    if (isNoneSelected) {
      checkoutBtn.classList.add('disabled-empty');
      checkoutBtn.style.opacity = '0.6';
      if (span) span.textContent = isEn ? 'No models selected (0đ)' : 'Chưa chọn mẫu xe nào (0đ)';
    } else if (hasAnyPreOrder) {
      checkoutBtn.classList.remove('disabled-empty');
      checkoutBtn.style.opacity = '1';
      if (span) span.textContent = isEn ? `Proceed to Pre-Order (${formatVND(totalDeposit)})` : `Tiến Hành Đặt Cọc Ngay (${formatVND(totalDeposit)})`;
    } else {
      checkoutBtn.classList.remove('disabled-empty');
      checkoutBtn.style.opacity = '1';
      if (span) span.textContent = isEn ? `Proceed to Checkout (${formatVND(total)})` : `Tiến Hành Mua Hàng (${formatVND(total)})`;
    }
  }
}

function openCartDrawer() {
  if (typeof isChatOpen !== 'undefined' && isChatOpen && typeof closeAiChat === 'function') {
    closeAiChat();
  }
  renderCartDrawer();
  const overlay = document.getElementById('cartDrawerOverlay');
  if (overlay) overlay.classList.add('active');
}

function closeCartDrawer() {
  const overlay = document.getElementById('cartDrawerOverlay');
  if (overlay) overlay.classList.remove('active');
}

// =====================================================================
// 10. MODAL CHI TIẾT SẢN PHẨM CỠ LỚN (MULTI-IMAGE GALLERY, ĐÃ BÁN THẬT, BOX/CARD & SẢN PHẨM LIÊN QUAN)
// =====================================================================
let activeQuickViewState = {
  productId: null,
  images: [],
  activeIndex: 0,
  title: '',
  lightboxIndex: 0
};

function buildQuickViewGalleryHTML(pId, pName, galleryImages, activeIndex, pricing, isSoldOut, isEn) {
  const imgs = Array.isArray(galleryImages) && galleryImages.length > 0 ? galleryImages : ['image/hero-banner.jpg'];
  const total = imgs.length;
  const safeIdx = Math.max(0, Math.min(total - 1, Number(activeIndex) || 0));
  const mainSrc = imgs[safeIdx];

  const prod = (allProducts && allProducts.length ? allProducts : FALLBACK_PRODUCTS).find(p => (p.ProductId || p.id) == pId);
  const rawCardImg = prod?.cardImageUrl || prod?.CardImageUrl || '';
  const cardImgResolved = rawCardImg ? resolveStorefrontImageUrl(rawCardImg) : '';
  const isViewingCard = Boolean(cardImgResolved && matchStorefrontImageUrls(mainSrc, cardImgResolved));

  // Dãy các thumbnails nằm ngay dưới Ảnh chính: Hiển thị trọn vẹn từ Ảnh 1 đến N (kèm badge nhận diện Card)
  let subRowHtml = '';
  if (total >= 2) {
    const subItems = [];
    for (let subIdx = 0; subIdx < total; subIdx++) {
      const subSrc = imgs[subIdx];
      const isActiveSub = safeIdx === subIdx;
      const isThisCard = Boolean(cardImgResolved && matchStorefrontImageUrls(subSrc, cardImgResolved));
      const isFirstThumb = (subIdx === 0);
      const tooltip = isThisCard
        ? (isEn ? 'View Blister Card photo' : 'Xem Ảnh Bản Vỉ Card')
        : (isFirstThumb ? (isEn ? 'View Main photo (#1)' : 'Xem Ảnh chính (#1)') : (isEn ? `View photo #${subIdx + 1}` : `Xem Ảnh ${subIdx + 1}`));

      subItems.push(`
        <div class="qv-gallery-subitem ${isActiveSub ? 'active' : ''} ${isThisCard ? 'is-card-sub' : ''}" onclick="setQuickViewMainImage(${subIdx}, event)" title="${escapeHtml(tooltip)}">
          ${isThisCard ? '<span class="qv-thumb-card-tag" style="position:absolute; top:3px; right:3px; background:#ec4899; color:#fff; font-size:8px; padding:1px 4px; border-radius:3px; z-index:2; font-weight:800;" title="Ảnh Bản Card"><i class="fa-solid fa-shield-halved"></i> Card</span>' : ''}
          ${isFirstThumb && total > 1 && !isThisCard ? '<span style="position:absolute; top:3px; left:3px; background:#0f172a; color:#fff; font-size:8px; padding:1px 4px; border-radius:3px; z-index:2; font-weight:700;">#1</span>' : ''}
          <img src="${escapeHtml(subSrc)}" alt="${escapeHtml(pName)} - ${subIdx + 1}" loading="lazy" onerror="this.onerror=null; this.src='image/hero-banner.jpg';">
        </div>
      `);
    }

    if (total >= 6) {
      subItems.push(`
        <div class="qv-gallery-subitem qv-subitem-viewall" onclick="openStorefrontGalleryLightbox(0, event)" title="${isEn ? `View all ${total} photos` : `Xem toàn bộ ${total} ảnh`}">
          <i class="fa-solid fa-expand" style="font-size:15px; color:var(--color-primary, #e10600); margin-bottom:2px;"></i>
          <span style="font-size:10px; font-weight:800; line-height:1.2;">+${total}<br><span style="font-size:8.5px; color:#64748b;">${isEn ? 'All' : 'Tất cả'}</span></span>
        </div>
      `);
    }
    subRowHtml = `<div class="qv-gallery-subrow ${total >= 5 ? 'is-scrollable' : ''}">${subItems.join('')}</div>`;
  }

  return `
    <div class="qv-gallery-main" onclick="openStorefrontGalleryLightbox(${safeIdx}, event)" title="${isEn ? 'Click to view full-screen gallery' : 'Bấm để phóng to toàn màn hình'}">
      <div class="qv-main-badge-left">
        ${pricing && pricing.hasDiscount && !isSoldOut ? `<span style="background:var(--color-primary, #e10600); color:#fff; font-size:11px; font-weight:800; padding:4px 10px; border-radius:7px; box-shadow:0 4px 10px rgba(var(--color-primary-rgb), 0.3);">-${pricing.discountPercent}% ${isEn ? 'OFF' : 'TRỰC TIẾP'}</span>` : ''}
      </div>
      <div class="qv-main-counter-right">
        <i class="fa-regular fa-images"></i>
        <span>${safeIdx + 1} / ${total}</span>
      </div>
      ${total > 1 ? `
        <button type="button" class="qv-main-nav-btn prev" onclick="stepQuickViewMainImage(-1, event)" aria-label="Ảnh trước" title="${isEn ? 'Previous photo' : 'Ảnh trước'}">
          <i class="fa-solid fa-chevron-left"></i>
        </button>
        <button type="button" class="qv-main-nav-btn next" onclick="stepQuickViewMainImage(1, event)" aria-label="Ảnh tiếp" title="${isEn ? 'Next photo' : 'Ảnh tiếp theo'}">
          <i class="fa-solid fa-chevron-right"></i>
        </button>
      ` : ''}
      <img class="qv-main-photo" id="qvMainImg_${pId}" src="${escapeHtml(mainSrc)}" alt="${escapeHtml(pName)}" onerror="this.onerror=null; this.src='image/hero-banner.jpg';">
      <span class="qv-zoom-hint-pill">
        <i class="fa-solid fa-magnifying-glass-plus"></i> ${isEn ? 'Zoom' : 'Phóng to'}
      </span>
    </div>
    ${subRowHtml}
  `;
}

function refreshQuickViewGalleryDOM() {
  const pId = activeQuickViewState.productId;
  if (!pId) return;
  const mount = document.getElementById(`qvGalleryMount_${pId}`);
  if (!mount) return;
  const prod = (allProducts && allProducts.length ? allProducts : FALLBACK_PRODUCTS).find(p => (p.ProductId || p.id) == pId);
  const isEn = typeof currentSiteLang !== 'undefined' && currentSiteLang === 'en';
  const pricing = prod ? getProductBoxCardPricing(prod) : null;
  const pStock = prod ? (typeof prod.Stock === 'number' ? prod.Stock : (typeof prod.stock === 'number' ? prod.stock : 0)) : 1;
  const isSoldOut = prod ? (String(prod.Status || prod.status || '').toLowerCase() === 'sold_out' || pStock <= 0) : false;

  mount.innerHTML = buildQuickViewGalleryHTML(
    pId,
    activeQuickViewState.title || (prod && (prod.Name || prod.name)) || 'MINI GT 1:64',
    activeQuickViewState.images,
    activeQuickViewState.activeIndex,
    pricing,
    isSoldOut,
    isEn
  );
}

function setQuickViewMainImage(targetIndex, event) {
  if (event && event.stopPropagation) event.stopPropagation();
  const total = activeQuickViewState.images.length;
  if (!total) return;
  const idx = Number(targetIndex) || 0;
  // Nếu người dùng bấm lại đúng ảnh phụ đang xem -> tự động quay về Ảnh 1 (ảnh chính) rất tiện lợi
  if (idx > 0 && activeQuickViewState.activeIndex === idx) {
    activeQuickViewState.activeIndex = 0;
  } else {
    activeQuickViewState.activeIndex = ((idx % total) + total) % total;
  }
  refreshQuickViewGalleryDOM();
}
window.setQuickViewMainImage = setQuickViewMainImage;

function stepQuickViewMainImage(delta, event) {
  if (event && event.stopPropagation) event.stopPropagation();
  const total = activeQuickViewState.images.length;
  if (total <= 1) return;
  activeQuickViewState.activeIndex = ((activeQuickViewState.activeIndex + delta) % total + total) % total;
  refreshQuickViewGalleryDOM();
}
window.stepQuickViewMainImage = stepQuickViewMainImage;

function openStorefrontGalleryLightbox(startIndex = 0, event = null) {
  if (event && event.stopPropagation) event.stopPropagation();
  const imgs = activeQuickViewState.images || [];
  if (!imgs.length) return;
  const overlay = document.getElementById('productGalleryLightbox');
  if (!overlay) return;

  const total = imgs.length;
  activeQuickViewState.lightboxIndex = Math.max(0, Math.min(total - 1, Number(startIndex) || 0));
  renderStorefrontGalleryLightbox();
  overlay.classList.add('active');
}
window.openStorefrontGalleryLightbox = openStorefrontGalleryLightbox;

function closeStorefrontGalleryLightbox() {
  const overlay = document.getElementById('productGalleryLightbox');
  if (overlay) overlay.classList.remove('active');
}
window.closeStorefrontGalleryLightbox = closeStorefrontGalleryLightbox;

function stepStorefrontGalleryLightbox(delta) {
  const imgs = activeQuickViewState.images || [];
  if (imgs.length <= 1) return;
  activeQuickViewState.lightboxIndex = ((activeQuickViewState.lightboxIndex + delta) % imgs.length + imgs.length) % imgs.length;
  renderStorefrontGalleryLightbox();
}
window.stepStorefrontGalleryLightbox = stepStorefrontGalleryLightbox;

function selectStorefrontLightboxImage(idx) {
  const imgs = activeQuickViewState.images || [];
  if (!imgs.length) return;
  activeQuickViewState.lightboxIndex = Math.max(0, Math.min(imgs.length - 1, Number(idx) || 0));
  renderStorefrontGalleryLightbox();
}
window.selectStorefrontLightboxImage = selectStorefrontLightboxImage;

function renderStorefrontGalleryLightbox() {
  const imgs = activeQuickViewState.images || [];
  if (!imgs.length) return;
  const isEn = typeof currentSiteLang !== 'undefined' && currentSiteLang === 'en';
  const idx = Math.max(0, Math.min(imgs.length - 1, activeQuickViewState.lightboxIndex || 0));

  const mainImgEl = document.getElementById('productLightboxMainImg');
  const counterEl = document.getElementById('productLightboxCounter');
  const titleEl = document.getElementById('productLightboxTitle');
  const prevBtn = document.getElementById('productLightboxPrevBtn');
  const nextBtn = document.getElementById('productLightboxNextBtn');
  const thumbsEl = document.getElementById('productLightboxThumbs');

  if (mainImgEl) mainImgEl.src = imgs[idx];
  if (counterEl) counterEl.textContent = isEn ? `Photo ${idx + 1} / ${imgs.length}` : `Ảnh ${idx + 1} / ${imgs.length}`;
  if (titleEl) titleEl.textContent = activeQuickViewState.title || '';
  if (prevBtn) prevBtn.style.display = imgs.length > 1 ? 'inline-flex' : 'none';
  if (nextBtn) nextBtn.style.display = imgs.length > 1 ? 'inline-flex' : 'none';

  if (thumbsEl) {
    thumbsEl.innerHTML = imgs.map((url, i) => `
      <div class="storefront-lightbox-thumb ${i === idx ? 'active' : ''}" onclick="selectStorefrontLightboxImage(${i})" title="${isEn ? `Photo ${i + 1}` : `Ảnh ${i + 1}`}">
        <img src="${escapeHtml(url)}" alt="Thumb ${i + 1}" onerror="this.onerror=null; this.src='image/hero-banner.jpg';">
        <span>${i + 1}</span>
      </div>
    `).join('');
  }
}

function updateQuickViewPriceDisplay(productId) {
  const prod = (allProducts && allProducts.length ? allProducts : FALLBACK_PRODUCTS).find(p => (p.ProductId || p.id) == productId);
  if (!prod) return;
  const isEn = typeof currentSiteLang !== 'undefined' && currentSiteLang === 'en';
  const pricing = getProductBoxCardPricing(prod);
  const chosen = getSelectedPackForProduct(prod) === 'card' ? 'card' : 'box';
  const isPreOrder = String(prod.Status || prod.status || '').toLowerCase() === 'pre_order';
  const isSoldOut = String(prod.Status || prod.status || '').toLowerCase() === 'sold_out' || (!isPreOrder && Number(prod.Stock ?? prod.stock ?? 0) <= 0);
  const qtyInput = document.getElementById(`qvQtyInput_${productId}`);
  const qty = Math.max(1, parseInt(qtyInput ? qtyInput.value : '1', 10) || 1);

  const unitFinal = chosen === 'card' ? pricing.finalPriceCard : pricing.finalPriceBox;
  const unitOrig = chosen === 'card' ? pricing.priceCard : pricing.priceBox;
  const totalFinal = unitFinal * qty;
  const totalOrig = unitOrig * qty;

  const currEl = document.getElementById(`qvCurrentPrice_${productId}`);
  if (currEl) currEl.textContent = formatVND(totalFinal);

  const oldEl = document.getElementById(`qvOldPrice_${productId}`);
  if (oldEl) {
    if (pricing.hasDiscount && totalOrig > totalFinal) {
      oldEl.textContent = formatVND(totalOrig);
      oldEl.style.display = 'inline';
    } else {
      oldEl.style.display = 'none';
    }
  }

  const depPct = Number(prod.DepositPercent || prod.depositPercent || 30);
  const depHintEl = document.getElementById(`qvPreorderDepNote_${productId}`);
  if (depHintEl && isPreOrder) {
    const depMoney = formatVND(Math.round((totalFinal * (depPct / 100)) / 1000) * 1000);
    depHintEl.innerHTML = `<i class="fa-solid fa-shield-check" style="margin-right:4px; color:#059669;"></i> <strong>${isEn ? 'Deposit Policy:' : 'Chính sách đặt cọc:'}</strong> ${isEn ? `Deposit only <strong>${depPct}%</strong> (${depMoney}). Admin will notify via Zalo/Email upon arrival.` : `Khách hàng chỉ cọc trước <strong>${depPct}%</strong> (${depMoney}). Khi lô xe cập bến kho Biên Hòa, Admin sẽ liên hệ qua Zalo / Email trước khi giao.`}`;
  }

  const actionBtn = document.getElementById(`qvActionBtn_${productId}`);
  if (actionBtn && !actionBtn.disabled && !isSoldOut) {
    actionBtn.innerHTML = `<i class="fa-solid fa-bag-shopping"></i> <span>${isPreOrder ? (isEn ? 'Pre-Order' : 'Đặt cọc') : (isEn ? 'Buy Now' : 'Mua ngay')} • ${formatVND(totalFinal)}</span>`;
  }

  // Đồng bộ trạng thái nút +/- theo giới hạn kho hiện tại (giữ onclick để bấm + vẫn hiện thông báo giới hạn)
  const packStock = chosen === 'card' ? (pricing.stockCard ?? 0) : (pricing.stockBox ?? 0);
  const totalStock = typeof prod.Stock === 'number' ? prod.Stock : (typeof prod.stock === 'number' ? prod.stock : packStock);
  const effectiveMax = isPreOrder
    ? Math.min(5, Math.max(1, packStock))
    : Math.max(1, Math.min(packStock, totalStock > 0 ? totalStock : packStock));
  const minusBtn = document.getElementById(`qvQtyMinus_${productId}`);
  const plusBtn = document.getElementById(`qvQtyPlus_${productId}`);
  const maxHintEl = document.getElementById(`qvMaxStockHint_${productId}`);
  if (minusBtn) minusBtn.classList.toggle('is-min-reached', qty <= 1);
  if (plusBtn) {
    plusBtn.classList.toggle('is-max-reached', qty >= effectiveMax);
    plusBtn.removeAttribute('aria-disabled');
    plusBtn.title = qty >= effectiveMax
      ? (isEn ? `Maximum ${effectiveMax} available` : `Đã đạt tối đa ${effectiveMax} tại shop`)
      : (isEn ? 'Increase quantity' : 'Tăng số lượng');
  }
  if (maxHintEl && qty < effectiveMax) {
    maxHintEl.style.display = 'none';
  }
}
window.updateQuickViewPriceDisplay = updateQuickViewPriceDisplay;

const trackedProductClickSet = new Set();
function trackProductClickSilent(productId) {
  const pid = Number(productId || 0);
  if (!Number.isInteger(pid) || pid <= 0) return;
  if (trackedProductClickSet.has(pid)) return;
  trackedProductClickSet.add(pid);
  setTimeout(() => trackedProductClickSet.delete(pid), 4000);
  try {
    if (window.api && typeof window.api.post === 'function') {
      window.api.post('/api/analytics/track-click', { product_id: pid }).catch(() => {});
    } else {
      const headers = { 'Content-Type': 'application/json' };
      if (currentToken) headers['Authorization'] = `Bearer ${currentToken}`;
      fetch('/api/analytics/track-click', {
        method: 'POST',
        headers,
        body: JSON.stringify({ product_id: pid })
      }).catch(() => {});
    }
  } catch (_) {}
}

function changeQuickViewQty(productId, delta) {
  const input = document.getElementById(`qvQtyInput_${productId}`);
  if (!input) return;
  const isEn = typeof currentSiteLang !== 'undefined' && currentSiteLang === 'en';
  const prod = (allProducts && allProducts.length ? allProducts : FALLBACK_PRODUCTS).find(p => (p.ProductId || p.id) == productId);
  const pricing = prod ? getProductBoxCardPricing(prod) : null;
  const isPreOrder = prod ? String(prod.Status || prod.status || '').toLowerCase() === 'pre_order' : false;
  const chosenPack = prod ? getSelectedPackForProduct(prod) : 'box';
  let maxQty = 20;
  let packStock = 20;
  if (prod && pricing) {
    packStock = chosenPack === 'card' ? (pricing.stockCard ?? 0) : (pricing.stockBox ?? 0);
    const totalStock = typeof prod.Stock === 'number' ? prod.Stock : (typeof prod.stock === 'number' ? prod.stock : packStock);
    maxQty = isPreOrder
      ? Math.min(5, Math.max(1, packStock))
      : Math.max(1, Math.min(packStock, totalStock > 0 ? totalStock : packStock));
  }
  const current = parseInt(input.value, 10) || 1;
  const maxHintEl = document.getElementById(`qvMaxStockHint_${productId}`);
  if (delta > 0 && current >= maxQty) {
    const packLabel = chosenPack === 'card'
      ? (isEn ? 'Blister Card' : 'Bản Vỉ Card')
      : (isEn ? 'Paper Box' : 'Bản Hộp Box');
    const warnMsg = (isPreOrder && maxQty === 5 && packStock >= 5)
      ? (isEn
          ? 'Maximum 5 Pre-Order slots per model in a single order!'
          : 'Mỗi đơn chỉ được đặt cọc tối đa 5 xe cho mẫu này để đảm bảo quyền lợi sưu tầm!')
      : (isEn
          ? `Reached maximum available stock (${maxQty} ${packLabel})!`
          : `Đã đạt số lượng tối đa shop hiện có (${maxQty} ${chosenPack === 'card' ? 'vỉ Card' : 'hộp Box'})!`);
    showToast(warnMsg, 'warning');
    if (maxHintEl) {
      maxHintEl.innerHTML = `<i class="fa-solid fa-triangle-exclamation"></i><span>${escapeHtml(warnMsg)}</span>`;
      maxHintEl.style.display = 'flex';
    }
    updateQuickViewPriceDisplay(productId);
    return;
  }
  const next = Math.max(1, Math.min(maxQty, current + delta));
  input.value = String(next);
  if (maxHintEl && next < maxQty) {
    maxHintEl.style.display = 'none';
  }
  updateQuickViewPriceDisplay(productId);
}
window.changeQuickViewQty = changeQuickViewQty;

function copyProductLink(productId) {
  const isEn = typeof currentSiteLang !== 'undefined' && currentSiteLang === 'en';
  const url = window.location.origin + window.location.pathname + '#product-' + productId;
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(url).then(() => {
      showToast(isEn ? 'Product link copied to clipboard!' : 'Đã sao chép liên kết mẫu xe vào bộ nhớ tạm!', 'success');
    }).catch(() => {
      prompt(isEn ? 'Copy this product link:' : 'Sao chép liên kết mẫu xe:', url);
    });
  } else {
    prompt(isEn ? 'Copy this product link:' : 'Sao chép liên kết mẫu xe:', url);
  }
}
window.copyProductLink = copyProductLink;

function handleQuickViewPurchase(productId, event, buyNow = true) {
  const prod = (allProducts && allProducts.length ? allProducts : FALLBACK_PRODUCTS).find(p => (p.ProductId || p.id) == productId);
  const chosenPack = selectedCardPackaging[productId] || (prod ? getSelectedPackForProduct(prod) : 'box');
  const qtyInput = document.getElementById(`qvQtyInput_${productId}`);
  const qty = Math.max(1, parseInt(qtyInput ? qtyInput.value : '1', 10) || 1);

  if (!buyNow) {
    handleCardAction(productId, event, chosenPack, qty, true);
    return;
  }

  // MUA NGAY / ĐẶT CỌC: Bỏ qua bước xem giỏ hàng, chỉ chọn mẫu này và mở thẳng modal Thanh toán
  const ok = handleCardAction(productId, event, chosenPack, qty, false);
  if (ok) {
    cart.forEach(it => {
      it.selected = (it.productId == productId && it.packType === chosenPack);
    });
    saveCart();
    closeModal('quickViewModal');
    openCheckoutModal();
  }
}
window.handleQuickViewPurchase = handleQuickViewPurchase;

async function openQuickView(productId) {
  if (typeof isChatOpen !== 'undefined' && isChatOpen && typeof closeAiChat === 'function') {
    closeAiChat();
  }
  if (typeof pauseHeroSlider === 'function') pauseHeroSlider();

  let prod = (allProducts && allProducts.length ? allProducts : FALLBACK_PRODUCTS).find(p => (p.ProductId || p.id) == productId);
  if (!prod) {
    try {
      const res = await safeFetch(`/api/products/${productId}`);
      if (res && res.success && res.data) {
        prod = (window.api && window.api.normalizeProductObject) ? window.api.normalizeProductObject(res.data) : res.data;
        if (!Array.isArray(allProducts)) allProducts = [];
        allProducts.push(prod);
      }
    } catch (_) {}
  }
  if (!prod) return;

  const modal = document.getElementById('quickViewModal');
  const body = document.getElementById('quickViewModalBody');
  if (!modal || !body) return;

  const isEn = typeof currentSiteLang !== 'undefined' && currentSiteLang === 'en';
  const pId = prod.ProductId || prod.id;
  // Ghi nhớ mẫu xe khách đang xem để Bé Bot AI hiểu ngay ngữ cảnh khi khách hỏi "mẫu này / bản vỉ còn không?"
  try {
    window.__lastViewedProductSku = String(prod.Sku || prod.sku || '').trim().toUpperCase();
  } catch (_) {}

  try {
    history.replaceState(null, '', '#product-' + pId);
  } catch (_) {}
  const pName = prod.Name || prod.name || 'MINI GT 1:64';
  const galleryImages = getProductGalleryImages(prod);
  const soldCount = getProductRealSoldCount(prod);
  const soldBox = Math.max(0, parseInt(prod.soldBox ?? prod.SoldBox ?? 0, 10) || 0);
  const soldCard = Math.max(0, parseInt(prod.soldCard ?? prod.SoldCard ?? 0, 10) || 0);

  const pricing = getProductBoxCardPricing(prod);
  const activePack = getSelectedPackForProduct(prod);
  const rawCardImg = prod.cardImageUrl || prod.CardImageUrl;
  let initialActiveIndex = 0;
  if (activePack === 'card' && rawCardImg) {
    const cardIdx = findImageIndexInGallery(galleryImages, rawCardImg);
    if (cardIdx !== -1) {
      initialActiveIndex = cardIdx;
    } else {
      const resolvedCard = resolveStorefrontImageUrl(rawCardImg);
      galleryImages.splice(1, 0, resolvedCard);
      initialActiveIndex = 1;
    }
  }

  activeQuickViewState = {
    productId: pId,
    images: galleryImages,
    activeIndex: initialActiveIndex,
    title: pName,
    lightboxIndex: initialActiveIndex
  };

  const pSku = prod.Sku || prod.sku || 'MGT';
  const pCarNum = prod.CarNumber || prod.carNumber || (pSku ? pSku.replace(/\D/g, '').replace(/^0+/, '') : '') || '64';
  const pBrand = prod.Brand || prod.brand || 'MINI GT';
  const pScale = prod.Scale || prod.scale || '1:64';
  const rawCatName = prod.CategoryName || prod.categoryName || (prod.category && prod.category.name) || '';
  const pCategoryName = (rawCatName && rawCatName !== 'undefined') ? rawCatName : (isEn ? '1:64 Diecast Collection' : 'Bộ sưu tập Diecast 1:64');
  const rawEdition = String(prod.EditionNote || prod.editionNote || '').trim();
  const isGenericEdition = !rawEdition || ['Box & Blister', 'Box & Card', 'Đầy đủ Hộp Box & Vỉ Card', 'Paper Box Only', 'Chỉ Bản Hộp Giấy (Box)'].includes(rawEdition);
  const pEdition = isGenericEdition ? '' : rawEdition;
  const pDesc = prod.Description || prod.description || 'Mô hình diecast tỉ lệ 1:64 chính hãng bản quyền, thân kim loại nguyên khối, lốp cao su Real Riders.';
  const pStock = typeof prod.Stock === 'number' ? prod.Stock : (typeof prod.stock === 'number' ? prod.stock : 0);
  const isPreOrder = String(prod.Status || prod.status || '').toLowerCase() === 'pre_order';
  const isSoldOut = String(prod.Status || prod.status || '').toLowerCase() === 'sold_out' || (!isPreOrder && pStock <= 0);
  const isWish = isInWishlist(pId);

  const currentFinal = activePack === 'card' ? pricing.finalPriceCard : pricing.finalPriceBox;
  const currentOrig = activePack === 'card' ? pricing.priceCard : pricing.priceBox;
  const diffPrice = Math.max(40000, pricing.finalPriceCard - pricing.finalPriceBox);
  const expectedArrival = prod.ExpectedDelivery || prod.expectedDelivery || (isPreOrder ? 'Tháng 11/2026 (Có thể trễ hơn dự kiến)' : null);
  const depPct = Number(prod.DepositPercent || prod.depositPercent || 30);

  const isBoxDisabled = !pricing.isBoxAvailable;
  const isCardDisabled = !pricing.isCardAvailable;
  const boxReason = pricing.packagingType === 'card_only'
    ? (isEn ? 'Not produced in Box' : 'Hãng chỉ phát hành bản Card')
    : (pricing.stockBox <= 0 ? (isEn ? 'Out of Box stock' : 'Tạm hết bản Box') : '');
  const cardReason = pricing.packagingType === 'box_only'
    ? (isEn ? 'Not produced in Card' : 'Hãng chỉ phát hành bản Box')
    : (pricing.stockCard <= 0 ? (isEn ? 'Out of Card stock' : 'Tạm hết bản Card') : '');

  const boxStockLabel = isBoxDisabled
    ? boxReason
    : (isPreOrder ? (isEn ? 'Open for Pre-Order' : 'Đang nhận đặt cọc') : (isEn ? `${pricing.stockBox} Box in stock` : `Còn ${pricing.stockBox} hộp tại kho`));
  const cardStockLabel = isCardDisabled
    ? cardReason
    : (isPreOrder ? (isEn ? 'Open for Pre-Order' : 'Đang nhận đặt cọc') : (isEn ? `${pricing.stockCard} Card in stock` : `Còn ${pricing.stockCard} vỉ tại kho`));

  const packModeText = pricing.packagingType === 'box_only'
    ? (isEn ? 'Paper Box Only' : 'Chỉ Bản Hộp Giấy (Box)')
    : (pricing.packagingType === 'card_only'
      ? (isEn ? 'Blister Card Only' : 'Chỉ Bản Vỉ Nhựa (Card)')
      : (isEn ? 'Both Box & Blister Card' : 'Đầy đủ Hộp Box & Vỉ Card'));

  const isDark = (typeof currentThemeMode !== 'undefined' ? currentThemeMode : (document.documentElement.getAttribute('data-theme') || 'light')) === 'dark';
  const qvBoxBg = isDark ? '#111a2e' : '#f8fafc';
  const qvBorderColor = isDark ? '#263554' : '#e2e8f0';
  const qvTextMain = isDark ? '#f8fafc' : '#0f172a';
  const qvTextMuted = isDark ? '#94a3b8' : '#475569';
  const qvPreorderBox = isDark
    ? 'background: rgba(109, 40, 217, 0.22); border: 1.5px solid rgba(167, 139, 250, 0.35); color: #ddd6fe;'
    : 'background: #f5f3ff; border: 1.5px solid #c4b5fd; color: #5b21b6;';
  const qvPreorderText = isDark ? '#e9d5ff' : '#4c1d95';
  const qvPreorderHi = isDark ? '#c4b5fd' : '#6d28d9';
  const dispArrival = isEn ? String(expectedArrival).replace('Tháng ', 'Nov ') : expectedArrival;

  const soldBreakdownHint = (soldCount > 0 && (soldBox > 0 || soldCard > 0))
    ? ` (${isEn ? `Box: ${soldBox} • Card: ${soldCard}` : `Box: ${soldBox} • Card: ${soldCard}`})`
    : '';

  body.innerHTML = `
    <div class="qv-detail-grid">
      <!-- CỘT TRÁI: MULTI-IMAGE GALLERY (ẢNH 1 Ở TRÊN + ẢNH 2, 3, 4 KẾ NHAU Ở DƯỚI + +N TRÊN ẢNH 4) -->
      <div class="qv-gallery-col">
        <div id="qvGalleryMount_${pId}">
          ${buildQuickViewGalleryHTML(pId, pName, galleryImages, initialActiveIndex, pricing, isSoldOut, isEn)}
        </div>
        <div class="qv-guarantee-strip">
          <div class="qv-guarantee-chip">
            <i class="fa-solid fa-certificate"></i>
            <span>${isEn ? '100% Official Sealed' : '100% Chính hãng Nguyên seal'}</span>
          </div>
          <div class="qv-guarantee-chip">
            <i class="fa-solid fa-box-open"></i>
            <span>${isEn ? '4-Layer Corner Mint Pack' : 'Bọc chống sốc 4 lớp'}</span>
          </div>
          <div class="qv-guarantee-chip">
            <i class="fa-solid fa-truck-fast"></i>
            <span>${isEn ? 'SPX Express Nationwide' : 'Giao nhanh SPX toàn quốc'}</span>
          </div>
        </div>

        <!-- Mô tả chi tiết mô hình đặt cân đối ngay dưới Gallery cột trái (không để khoảng trắng lệch cột) -->
        <div class="qv-description-box qv-desc-under-gallery">
          <div class="qv-description-title">
            <i class="fa-solid fa-circle-info" style="color:var(--color-primary, #e10600);"></i>
            <span>${isEn ? 'Collector Model Description' : 'Mô tả chi tiết mô hình'}</span>
          </div>
          <div class="qv-description-content">${escapeHtml(pDesc)}</div>
        </div>
      </div>

      <!-- CỘT PHẢI: THÔNG TIN CHI TIẾT ĐẦY ĐỦ, ĐÃ BÁN THẬT, CHỌN BOX/CARD & MUA HÀNG -->
      <div class="qv-info-col">
        <div class="qv-top-meta-row" style="display:flex; justify-content:space-between; align-items:center;">
          <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap;">
            <span class="badge ${isPreOrder ? 'badge-preorder' : (isSoldOut ? 'badge-soldout' : 'badge-instock')}">
              ${isPreOrder ? 'PRE-ORDER 2026' : (isSoldOut ? (isEn ? 'SOLD OUT' : 'HẾT HÀNG') : (isEn ? 'IN STOCK' : 'SẴN HÀNG GIAO NGAY'))}
            </span>
            <span class="qv-brand-pill"><i class="fa-solid fa-shield-halved" style="color:var(--color-primary, #ef4444);"></i> ${escapeHtml(pBrand)}</span>
            <span style="font-size:12px; color:${qvTextMuted}; font-weight:800; font-family:monospace;">#${escapeHtml(pSku)} • Car #${escapeHtml(String(pCarNum))}</span>
          </div>
          <button type="button" class="btn btn-outline btn-sm" onclick="copyProductLink(${pId})" style="padding:3px 9px; font-size:11.5px; border-radius:6px; height:28px; display:inline-flex; align-items:center; gap:5px; font-weight:700;" title="${isEn ? 'Copy link to share this model' : 'Sao chép link chia sẻ mẫu xe này'}">
            <i class="fa-solid fa-share-nodes" style="color:var(--color-primary);"></i>
            <span>${isEn ? 'Share' : 'Chia sẻ'}</span>
          </button>
        </div>

        <h2 class="qv-product-title" style="color: ${qvTextMain};">${escapeHtml(pName)}</h2>

        <!-- Thanh chỉ số thực tế: Đã bán thật + Tồn kho thực tế -->
        <div class="qv-metrics-bar">
          <div class="qv-metric-pill">
            <span id="qvSoldMetric_${pId}" class="qv-sold-highlight ${soldCount === 0 ? 'zero' : ''}">
              <i class="fa-solid ${soldCount > 0 ? 'fa-circle-check' : 'fa-chart-simple'}"></i>
              ${isEn ? `Sold: ${soldCount} pcs` : `Đã bán: ${soldCount} chiếc`}${escapeHtml(soldBreakdownHint)}
            </span>
          </div>
          <span class="qv-metric-divider"></span>
          <div class="qv-metric-pill" id="qvStockMetric_${pId}">
            <i class="fa-solid fa-warehouse" style="color:${isSoldOut ? '#dc2626' : '#059669'};"></i>
            <span>${isSoldOut
              ? (isEn ? 'Out of stock' : 'Tạm hết hàng')
              : (isPreOrder
                ? (isEn ? `Pre-Order Slots: ${pStock}` : `Suất cọc còn: ${pStock} xe`)
                : (isEn ? `In Stock: ${pStock} pcs` : `Kho sẵn: ${pStock} chiếc`))}</span>
          </div>
        </div>

        <!-- Khung giá động theo quy cách Box / Card & Số lượng -->
        <div id="qvPriceBox_${pId}" style="padding: 12px 16px; background: ${qvBoxBg}; border-radius: 12px; border: 1.5px solid ${qvBorderColor};">
          <div style="display:flex; align-items:baseline; gap:10px; flex-wrap:wrap;">
            <span id="qvCurrentPrice_${pId}" style="font-size: 1.7rem; font-weight: 900; color: var(--color-primary, #e10600); letter-spacing:-0.02em;">${formatVND(currentFinal)}</span>
            <span id="qvOldPrice_${pId}" style="font-size: 0.98rem; color: #94a3b8; text-decoration: line-through; display: ${pricing.hasDiscount && currentOrig > currentFinal ? 'inline' : 'none'};">${formatVND(currentOrig)}</span>
            ${pricing.hasDiscount ? `<span style="font-size:11.5px; font-weight:800; color:#059669; background:rgba(16, 185, 129, 0.15); padding:3px 9px; border-radius:99px;">${isEn ? `Save ${pricing.discountPercent}% (-${formatVND(currentOrig - currentFinal)})` : `Đã trừ ${pricing.discountPercent}% (-${formatVND(currentOrig - currentFinal)})`}</span>` : ''}
          </div>
          <div id="qvPackHint_${pId}" style="font-size:12px; color:${qvTextMuted}; margin-top:4px; font-weight:600;">
            ${activePack === 'box'
              ? ((pricing.packagingType === 'both' && pricing.finalPriceCard > pricing.finalPriceBox)
                  ? (isEn ? `<i class="fa-solid fa-box" style="margin-right:4px; color:#3b82f6;"></i> Sealed Paper Box — Saves ${formatVND(pricing.finalPriceCard - pricing.finalPriceBox)} vs Card` : `<i class="fa-solid fa-box" style="margin-right:4px; color:#3b82f6;"></i> Bản Hộp Giấy (Box) nguyên seal — Rẻ hơn bản Card ${formatVND(pricing.finalPriceCard - pricing.finalPriceBox)}`)
                  : (isEn ? `<i class="fa-solid fa-box" style="margin-right:4px; color:#3b82f6;"></i> Official Factory Sealed Box Edition` : `<i class="fa-solid fa-box" style="margin-right:4px; color:#3b82f6;"></i> Bản Hộp Giấy (Box) nguyên seal chính hãng`))
              : (isEn ? `<i class="fa-solid fa-shield-halved" style="margin-right:4px; color:#ec4899;"></i> Collector Blister Card — Dustproof display packaging` : `<i class="fa-solid fa-shield-halved" style="margin-right:4px; color:#ec4899;"></i> Bản Vỉ Nhựa (Card Blister) seal trưng bày chống bụi cao cấp`)}
          </div>
        </div>

        ${isPreOrder && expectedArrival ? `
          <div style="padding: 11px 14px; ${qvPreorderBox} border-radius: 12px;">
            <div style="font-weight: 800; font-size: 12.5px; display: flex; align-items: center; gap: 6px;">
              <i class="fa-solid fa-calendar-check" style="color: #7c3aed;"></i> ${isEn ? 'PRE-ORDER BATCH INFORMATION' : 'THÔNG TIN ĐỢT HÀNG PRE-ORDER'}
            </div>
            <div style="margin-top: 5px; font-size: 12.5px; color: ${qvPreorderText};">
              <i class="fa-regular fa-calendar-days" style="margin-right:4px; color:#7c3aed;"></i> <strong>${isEn ? 'Estimated Arrival:' : 'Hàng dự kiến về kho:'}</strong> <span style="font-weight: 800; color: ${qvPreorderHi};">${escapeHtml(dispArrival)}</span>
            </div>
            <div id="qvPreorderDepNote_${pId}" style="margin-top: 4px; font-size: 11.5px; color: ${qvPreorderHi}; line-height: 1.45;">
              <i class="fa-solid fa-shield-check" style="margin-right:4px; color:#059669;"></i> <strong>${isEn ? 'Deposit Policy:' : 'Chính sách đặt cọc:'}</strong> ${isEn ? `Deposit only <strong>${depPct}%</strong> (${formatVND(Math.round((currentFinal * (depPct / 100)) / 1000) * 1000)}). Admin will notify via Zalo/Email upon arrival.` : `Khách hàng chỉ cọc trước <strong>${depPct}%</strong> (${formatVND(Math.round((currentFinal * (depPct / 100)) / 1000) * 1000)}). Khi lô xe cập bến kho Biên Hòa, Admin sẽ liên hệ qua Zalo / Email trước khi giao.`}
            </div>
          </div>
        ` : ''}

        <!-- Bộ chọn quy cách đóng gói tương tác (Box vs Blister Card) -->
        <div>
          <div style="font-size:11.5px; font-weight:800; color:${qvTextMuted}; text-transform:uppercase; letter-spacing:0.04em; margin-bottom:6px;">
            ${isEn ? 'Select Packaging (Box vs Blister Card):' : 'Chọn quy cách đóng gói (Box / Card):'}
          </div>
          <div class="qv-pack-selector" id="qvPackSelector_${pId}">
            <button type="button" class="qv-pack-option ${activePack === 'box' && !isBoxDisabled ? 'active' : ''} ${isBoxDisabled ? 'disabled' : ''}" ${isBoxDisabled ? 'disabled' : ''} onclick="selectQuickViewPack(${pId}, 'box')">
              <div class="qv-pack-opt-top">
                <span><i class="fa-solid fa-cube" style="color:#ea580c;"></i> ${isEn ? 'Paper Box' : 'Bản Hộp Giấy (Box)'}</span>
                ${activePack === 'box' && !isBoxDisabled ? '<i class="fa-solid fa-circle-check" style="color:var(--color-primary, #e10600);"></i>' : ''}
              </div>
              <div class="qv-pack-opt-price">${pricing.packagingType === 'card_only' ? (isEn ? 'Not Produced' : 'Không phát hành') : formatVND(pricing.finalPriceBox)}</div>
              <div class="qv-pack-opt-stock">${escapeHtml(boxStockLabel)}</div>
            </button>
            <button type="button" class="qv-pack-option ${activePack === 'card' && !isCardDisabled ? 'active' : ''} ${isCardDisabled ? 'disabled' : ''}" ${isCardDisabled ? 'disabled' : ''} onclick="selectQuickViewPack(${pId}, 'card')">
              <div class="qv-pack-opt-top">
                <span><i class="fa-solid fa-shield-halved" style="color:#2563eb;"></i> ${isEn ? 'Blister Card' : 'Bản Vỉ Nhựa (Card)'}</span>
                ${activePack === 'card' && !isCardDisabled ? '<i class="fa-solid fa-circle-check" style="color:var(--color-primary, #e10600);"></i>' : ''}
              </div>
              <div class="qv-pack-opt-price">${pricing.packagingType === 'box_only' ? (isEn ? 'Not Produced' : 'Không phát hành') : formatVND(pricing.finalPriceCard)}</div>
              <div class="qv-pack-opt-stock">${escapeHtml(cardStockLabel)}</div>
            </button>
          </div>
        </div>

        <!-- Chọn số lượng + Thêm giỏ + Mua ngay + Yêu thích (Chuẩn 1 hàng gọn đẹp trên PC, 2 hàng cân đối trên Mobile) -->
        <div class="qv-purchase-row">
          <div class="qv-qty-stepper" aria-label="Số lượng">
            <button type="button" id="qvQtyMinus_${pId}" onclick="changeQuickViewQty(${pId}, -1)" ${isSoldOut ? 'disabled' : ''}>−</button>
            <input type="number" id="qvQtyInput_${pId}" value="1" min="1" max="${isPreOrder ? Math.min(5, Math.max(1, activePack === 'card' ? pricing.stockCard : pricing.stockBox)) : Math.max(1, activePack === 'card' ? pricing.stockCard : pricing.stockBox)}" readonly>
            <button type="button" id="qvQtyPlus_${pId}" onclick="changeQuickViewQty(${pId}, 1)" ${isSoldOut ? 'disabled' : ''}>+</button>
          </div>

          <button type="button" class="btn btn-outline qv-btn-cart" ${isSoldOut ? 'disabled' : ''} onclick="handleQuickViewPurchase(${pId}, event, false)">
            <i class="fa-solid fa-cart-plus"></i>
            <span>${isEn ? 'Add Cart' : 'Thêm giỏ'}</span>
          </button>

          <button type="button" class="btn btn-primary qv-btn-buy" id="qvActionBtn_${pId}" ${isSoldOut ? 'disabled' : ''} onclick="handleQuickViewPurchase(${pId}, event, true)">
            ${isSoldOut
              ? `<span>${isEn ? 'Sold Out' : 'Hết hàng'}</span>`
              : `<i class="fa-solid fa-bag-shopping"></i> <span>${isPreOrder ? (isEn ? 'Pre-Order' : 'Đặt cọc') : (isEn ? 'Buy Now' : 'Mua ngay')} • ${formatVND(currentFinal)}</span>`}
          </button>

          <button type="button" class="btn btn-outline qv-btn-wish" id="quickViewWishlistBtn" onclick="toggleWishlist(${pId}, event);" title="${isWish ? 'Đã lưu yêu thích' : 'Yêu thích'}">
            <i class="fa-${isWish ? 'solid' : 'regular'} fa-heart" style="color:${isWish ? '#dc2626' : 'inherit'}; font-size: 15px;"></i>
          </button>
        </div>
        <div id="qvMaxStockHint_${pId}" class="qv-max-stock-hint" style="display:none;" role="status" aria-live="polite"></div>

        <!-- Bảng thông số kỹ thuật tinh gọn, khoa học cho Collector -->
        <div class="qv-specs-grid">
          <div class="qv-spec-item">
            <span class="qv-spec-label">${isEn ? 'Brand & Scale' : 'Thương hiệu & Tỉ lệ'}</span>
            <span class="qv-spec-val">${escapeHtml(pBrand)} • ${escapeHtml(pScale)} Diecast</span>
          </div>
          <div class="qv-spec-item">
            <span class="qv-spec-label">${isEn ? 'Official SKU / Car #' : 'Mã SKU / Số hiệu xe'}</span>
            <span class="qv-spec-val">#${escapeHtml(pSku)} (No. ${escapeHtml(String(pCarNum))})</span>
          </div>
          <div class="qv-spec-item">
            <span class="qv-spec-label">${isEn ? 'Collection' : 'Bộ sưu tập'}</span>
            <span class="qv-spec-val">${escapeHtml(pCategoryName)}</span>
          </div>
          <div class="qv-spec-item">
            <span class="qv-spec-label">${isEn ? 'Packaging & Stock' : 'Quy cách & Tồn kho'}</span>
            <span class="qv-spec-val">${escapeHtml(packModeText)} ${isPreOrder ? (isEn ? '(Pre-Order)' : '(Đang mở cọc)') : `(Box: ${pricing.stockBox} | Card: ${pricing.stockCard})`}</span>
          </div>
        </div>
      </div>
    </div>

    <!-- KHU VỰC ĐỒNG BỘ TRỰC TIẾP: ĐÁNH GIÁ KHÁCH HÀNG & MẪU XE CÙNG BỘ SƯU TẬP -->
    <div id="qvAsyncExtra_${pId}" class="qv-extra-wrap"></div>
  `;

  modal.classList.add('active');
  const modalContainer = modal.querySelector('.modal-container');
  if (modalContainer) modalContainer.scrollTop = 0;

  updateQuickViewPriceDisplay(pId);
  trackProductClickSilent(pId);
  // Tải ngầm chi tiết đầy đủ từ /api/products/:id (cập nhật tức thì bộ ảnh mới, đã bán thật, đánh giá & xe liên quan)
  loadQuickViewAsyncDetails(pId);
}

async function loadQuickViewAsyncDetails(productId) {
  try {
    const res = await safeFetch(`/api/products/${encodeURIComponent(productId)}`);
    if (!res || !res.success || !res.data) return;
    if (activeQuickViewState.productId != productId) return;

    const fullProd = (window.api && typeof window.api.normalizeProductObject === 'function')
      ? window.api.normalizeProductObject(res.data)
      : res.data;

    // Đồng bộ lại vào allProducts để card bên ngoài cũng có dữ liệu ảnh & đã bán mới nhất
    const idx = allProducts.findIndex(p => (p.ProductId || p.id) == productId);
    if (idx !== -1) {
      allProducts[idx] = Object.assign({}, allProducts[idx], fullProd);
    }

    const isEn = typeof currentSiteLang !== 'undefined' && currentSiteLang === 'en';
    const freshImages = getProductGalleryImages(fullProd);
    if (JSON.stringify(freshImages) !== JSON.stringify(activeQuickViewState.images)) {
      const curPack = getSelectedPackForProduct(fullProd);
      activeQuickViewState.images = freshImages;
      if (curPack === 'card') {
        const cardIdx = findImageIndexInGallery(freshImages, fullProd.cardImageUrl || fullProd.CardImageUrl);
        if (cardIdx !== -1) {
          activeQuickViewState.activeIndex = cardIdx;
        }
      } else {
        if (activeQuickViewState.activeIndex >= freshImages.length) {
          activeQuickViewState.activeIndex = 0;
        }
      }
      refreshQuickViewGalleryDOM();
    }

    // Cập nhật chỉ số Đã bán thật & Đánh giá mới nhất từ CSDL
    const freshSold = getProductRealSoldCount(fullProd);
    const freshSoldBox = Math.max(0, parseInt(fullProd.soldBox ?? fullProd.SoldBox ?? 0, 10) || 0);
    const freshSoldCard = Math.max(0, parseInt(fullProd.soldCard ?? fullProd.SoldCard ?? 0, 10) || 0);
    const soldEl = document.getElementById(`qvSoldMetric_${productId}`);
    if (soldEl) {
      const breakdown = (freshSold > 0 && (freshSoldBox > 0 || freshSoldCard > 0))
        ? ` (Box: ${freshSoldBox} • Card: ${freshSoldCard})`
        : '';
      soldEl.className = `qv-sold-highlight ${freshSold === 0 ? 'zero' : ''}`;
      soldEl.innerHTML = `<i class="fa-solid ${freshSold > 0 ? 'fa-circle-check' : 'fa-chart-simple'}"></i> ${isEn ? `Sold: ${freshSold} pcs` : `Đã bán: ${freshSold} chiếc`}${escapeHtml(breakdown)}`;
    }

    const relatedRaw = Array.isArray(res.data.related) && res.data.related.length > 0
      ? res.data.related
      : allProducts.filter(p => (p.ProductId || p.id) != productId && (p.CategoryId || p.categoryId) == (fullProd.CategoryId || fullProd.categoryId)).slice(0, 4);

    renderQuickViewExtraSection(productId, relatedRaw);
  } catch (_) {}
}

function renderQuickViewExtraSection(productId, related = []) {
  const extraEl = document.getElementById(`qvAsyncExtra_${productId}`);
  if (!extraEl) return;

  const isEn = typeof currentSiteLang !== 'undefined' && currentSiteLang === 'en';

  if (!related || related.length === 0) {
    extraEl.innerHTML = '';
    extraEl.style.display = 'none';
    return;
  }

  extraEl.style.display = 'block';
  extraEl.innerHTML = `
    <div>
      <h4 class="qv-extra-heading">
        <span><i class="fa-solid fa-layer-group" style="color:var(--color-primary, #e10600); margin-right:6px;"></i>${isEn ? 'Related Models in This Collection' : 'Mẫu Xe Cùng Bộ Sưu Tập Đề Xuất'}</span>
      </h4>
      <div class="qv-related-grid">
        ${related.slice(0, 4).map(rp => {
          const normR = (window.api && window.api.normalizeProductObject) ? window.api.normalizeProductObject(rp) : rp;
          const rId = normR.ProductId || normR.id;
          const rName = normR.Name || normR.name || 'MINI GT';
          const rImg = getProductGalleryImages(normR)[0];
          const rPricing = getProductBoxCardPricing(normR);
          const rSold = getProductRealSoldCount(normR);
          return `
            <div class="qv-related-card" onclick="openQuickView(${rId})">
              <img src="${escapeHtml(rImg)}" alt="${escapeHtml(rName)}" loading="lazy" onerror="this.onerror=null; this.src='image/hero-banner.jpg';">
              <div style="font-size:12px; font-weight:800; line-height:1.35; display:-webkit-box; -webkit-line-clamp:2; -webkit-box-orient:vertical; overflow:hidden;">${escapeHtml(rName)}</div>
              <div style="margin-top:auto; display:flex; align-items:center; justify-content:space-between; gap:4px; flex-wrap:wrap;">
                <strong style="color:#e10600; font-size:12.5px;">${formatVND(rPricing.finalPriceBox)}</strong>
                <span class="card-sold-badge ${rSold > 0 ? 'has-sales' : 'zero-sales'}">${isEn ? `Sold ${rSold}` : `Đã bán ${rSold}`}</span>
              </div>
            </div>
          `;
        }).join('')}
      </div>
    </div>
  `;
}

async function submitProductReview(event) {
  if (event && event.preventDefault) event.preventDefault();
}
window.submitProductReview = submitProductReview;

function selectQuickViewPack(productId, packType) {
  const prod = (allProducts && allProducts.length ? allProducts : FALLBACK_PRODUCTS).find(p => (p.ProductId || p.id) == productId);
  if (!prod) return;

  const isEn = typeof currentSiteLang !== 'undefined' && currentSiteLang === 'en';
  const pricing = getProductBoxCardPricing(prod);
  const chosen = packType === 'card' ? 'card' : 'box';
  if (chosen === 'box' && !pricing.isBoxAvailable) return;
  if (chosen === 'card' && !pricing.isCardAvailable) return;

  selectCardPackaging(productId, packType);
  const finalPrice = chosen === 'card' ? pricing.finalPriceCard : pricing.finalPriceBox;
  const origPrice = chosen === 'card' ? pricing.priceCard : pricing.priceBox;
  const diffPrice = Math.max(40000, pricing.finalPriceCard - pricing.finalPriceBox);
  const isPreOrder = String(prod.Status || prod.status || '').toLowerCase() === 'pre_order';

  const selector = document.getElementById(`qvPackSelector_${productId}`);
  if (selector) {
    const opts = selector.querySelectorAll('.qv-pack-option');
    if (opts.length >= 2) {
      opts[0].classList.toggle('active', chosen === 'box');
      opts[1].classList.toggle('active', chosen === 'card');
      const top0 = opts[0].querySelector('.qv-pack-opt-top');
      const top1 = opts[1].querySelector('.qv-pack-opt-top');
      if (top0) {
        const chk0 = top0.querySelector('.fa-circle-check');
        if (chosen === 'box' && !chk0) top0.insertAdjacentHTML('beforeend', '<i class="fa-solid fa-circle-check" style="color:var(--color-primary, #e10600);"></i>');
        if (chosen !== 'box' && chk0) chk0.remove();
      }
      if (top1) {
        const chk1 = top1.querySelector('.fa-circle-check');
        if (chosen === 'card' && !chk1) top1.insertAdjacentHTML('beforeend', '<i class="fa-solid fa-circle-check" style="color:var(--color-primary, #e10600);"></i>');
        if (chosen !== 'card' && chk1) chk1.remove();
      }
    }
  }

  // Clamp lại số lượng đang chọn theo tồn kho của bản vừa đổi
  const qtyInput = document.getElementById(`qvQtyInput_${productId}`);
  if (qtyInput && !isPreOrder) {
    const maxPackStock = Math.max(1, chosen === 'card' ? (pricing.stockCard ?? 1) : (pricing.stockBox ?? 1));
    qtyInput.max = String(maxPackStock);
    if ((parseInt(qtyInput.value, 10) || 1) > maxPackStock) {
      qtyInput.value = String(maxPackStock);
    }
  }

  updateQuickViewPriceDisplay(productId);

  const hintEl = document.getElementById(`qvPackHint_${productId}`);
  if (hintEl) {
    hintEl.innerHTML = chosen === 'box'
      ? ((pricing.packagingType === 'both' && pricing.finalPriceCard > pricing.finalPriceBox)
          ? (isEn ? `<i class="fa-solid fa-box" style="margin-right:4px; color:#3b82f6;"></i> Sealed Paper Box — Saves ${formatVND(pricing.finalPriceCard - pricing.finalPriceBox)} vs Card` : `<i class="fa-solid fa-box" style="margin-right:4px; color:#3b82f6;"></i> Bản Hộp Giấy (Box) nguyên seal — Rẻ hơn bản Card ${formatVND(pricing.finalPriceCard - pricing.finalPriceBox)}`)
          : (isEn ? `<i class="fa-solid fa-box" style="margin-right:4px; color:#3b82f6;"></i> Official Factory Sealed Box Edition` : `<i class="fa-solid fa-box" style="margin-right:4px; color:#3b82f6;"></i> Bản Hộp Giấy (Box) nguyên seal chính hãng`))
      : (isEn ? `<i class="fa-solid fa-shield-halved" style="margin-right:4px; color:#ec4899;"></i> Collector Blister Card — Dustproof display packaging` : `<i class="fa-solid fa-shield-halved" style="margin-right:4px; color:#ec4899;"></i> Bản Vỉ Nhựa (Card Blister) seal trưng bày chống bụi cao cấp`);
  }

  // Tự động chuyển ảnh lớn trong Gallery sang Ảnh Bản Card khi khách chọn bản Card
  if (chosen === 'card') {
    const rawCard = prod.cardImageUrl || prod.CardImageUrl;
    if (rawCard && activeQuickViewState && Array.isArray(activeQuickViewState.images)) {
      const cardIdx = findImageIndexInGallery(activeQuickViewState.images, rawCard);
      if (cardIdx !== -1) {
        activeQuickViewState.activeIndex = cardIdx;
      } else {
        const resolvedCard = resolveStorefrontImageUrl(rawCard);
        activeQuickViewState.images.splice(1, 0, resolvedCard);
        activeQuickViewState.activeIndex = 1;
      }
      refreshQuickViewGalleryDOM();
    }
  } else if (chosen === 'box') {
    if (activeQuickViewState && Array.isArray(activeQuickViewState.images)) {
      activeQuickViewState.activeIndex = 0;
      refreshQuickViewGalleryDOM();
    }
  }
}
window.selectQuickViewPack = selectQuickViewPack;

// =====================================================================
// 11. CHECKOUT & TẠO MÃ VIETQR TỰ ĐỘNG (NÂNG CẤP LOGIC VẬN HÀNH & COLLECTOR)
// =====================================================================
let currentCheckoutStep = 1;
let selectedCheckoutPaymentMethod = 'DEPOSIT';
let checkoutShippingMode = 'SPX_STANDARD';
let checkoutBoxProtector = false;
let checkoutAppliedVoucher = null;

function computeCustomerOrderFinancials(ord = {}) {
  const ordStatus = String(ord.Status || ord.status || 'PENDING').toUpperCase();
  const payMethod = String(ord.PaymentMethod || ord.paymentMethod || 'COD').toUpperCase();
  const payStatus = String(ord.PaymentStatus || ord.paymentStatus || 'UNPAID').toUpperCase();
  const shippingFee = Math.max(0, Number(ord.ShippingFee ?? ord.shippingFee ?? 0));
  const total = Math.max(0, Number(ord.Total ?? ord.total ?? ord.totalAmount ?? 0));
  const subtotal = Math.max(0, Number(ord.Subtotal ?? ord.subtotal ?? Math.max(0, total - shippingFee)));
  const noteStr = String(ord.Note ?? ord.note ?? '');
  const protectorFee = Number(ord.protectorFee ?? (/PROTECT|BẢO VỆ|PVC\s*15K/i.test(noteStr) ? 15000 : 0));
  const productPayable = Math.max(0, Number(ord.productPayable ?? Math.max(0, total - shippingFee)));
  const discountAmount = Math.max(0, Number(ord.discountAmount ?? Math.max(0, subtotal + protectorFee - productPayable)));
  const rawDeposit = Math.max(0, Number(ord.DepositAmount ?? ord.depositAmount ?? ord.totalDeposit ?? 0));

  const isCOD = payMethod === 'COD';
  const isPartialDeposit = payMethod === 'DEPOSIT' || (rawDeposit > 0 && rawDeposit < productPayable);
  const isFullTransfer = !isCOD && !isPartialDeposit;
  const depositAmount = isPartialDeposit
    ? (rawDeposit > 0 && rawDeposit <= productPayable ? rawDeposit : Math.round(productPayable * 0.3))
    : 0;

  const qrTransferAmount = isCOD ? 0 : (isPartialDeposit ? depositAmount : productPayable);
  const paidToShopAmount = payStatus === 'PAID'
    ? productPayable
    : ((payStatus === 'PARTIALLY_PAID' || payStatus === 'DEPOSIT_PAID') ? depositAmount : 0);

  const remainingProductAmount = (ordStatus === 'CANCELLED' || payStatus === 'PAID')
    ? 0
    : (isPartialDeposit ? Math.max(0, productPayable - depositAmount) : (isCOD ? productPayable : 0));

  const shippingPayableOnDelivery = (ordStatus === 'DELIVERED' || ordStatus === 'CANCELLED') ? 0 : shippingFee;
  const payableOnDelivery = (ordStatus === 'DELIVERED' || ordStatus === 'CANCELLED')
    ? 0
    : (remainingProductAmount + shippingPayableOnDelivery);

  return {
    ordStatus,
    payMethod,
    payStatus,
    subtotal,
    protectorFee,
    discountAmount,
    productPayable,
    shippingFee,
    total,
    isCOD,
    isPartialDeposit,
    isFullTransfer,
    depositAmount,
    qrTransferAmount,
    paidToShopAmount,
    remainingProductAmount,
    shippingPayableOnDelivery,
    payableOnDelivery
  };
}

function calculateCheckoutTotals() {
  const selectedItems = cart.filter(it => it.selected !== false);
  const subtotal = selectedItems.reduce((acc, it) => acc + (it.price * it.quantity), 0);

  const hasPreOrder = selectedItems.some(it => {
    const prod = (allProducts && allProducts.length ? allProducts : FALLBACK_PRODUCTS).find(p => (p.ProductId || p.id) == it.productId);
    return it.isPreOrder || (prod && String(prod.Status || prod.status || '').toLowerCase() === 'pre_order');
  });

  const totalDepositRaw = selectedItems
    .filter(it => {
      const prod = (allProducts && allProducts.length ? allProducts : FALLBACK_PRODUCTS).find(p => (p.ProductId || p.id) == it.productId);
      return it.isPreOrder || (prod && String(prod.Status || prod.status || '').toLowerCase() === 'pre_order');
    })
    .reduce((acc, it) => acc + ((it.depositAmount || Math.round(it.price * 0.3)) * it.quantity), 0);

  const rawCfgShipFee = Number(storeSettings?.shipping_fee);
  const configuredShipFee = Number.isFinite(rawCfgShipFee) && rawCfgShipFee >= 0 ? rawCfgShipFee : 11000;
  let shippingFee = configuredShipFee;
  let shippingLabel = 'SPX Express Tiêu Chuẩn (Trả riêng cho bưu tá SPX)';
  if (checkoutShippingMode === 'SHOWROOM_PICKUP') {
    shippingFee = 0;
    shippingLabel = 'Nhận trực tiếp tại Showroom Biên Hòa (0đ • Giữ tối đa 7 ngày)';
  }

  checkoutBoxProtector = false;
  const protectorFee = 0;

  let voucherDiscount = 0;
  let voucherDesc = '';
  if (checkoutAppliedVoucher) {
    if (checkoutAppliedVoucher.minOrderAmount && subtotal < checkoutAppliedVoucher.minOrderAmount) {
      voucherDiscount = 0;
      voucherDesc = `(Chưa đạt đơn tối thiểu ${formatVND(checkoutAppliedVoucher.minOrderAmount)})`;
    } else if (checkoutAppliedVoucher.discountType === 'percent') {
      const pct = Math.min(10, Math.max(1, Number(checkoutAppliedVoucher.discountValue || 0)));
      voucherDiscount = Math.round(subtotal * (pct / 100));
      if (checkoutAppliedVoucher.maxDiscount && voucherDiscount > checkoutAppliedVoucher.maxDiscount) {
        voucherDiscount = checkoutAppliedVoucher.maxDiscount;
      }
    } else {
      voucherDiscount = Math.min(subtotal, Number(checkoutAppliedVoucher.discountValue || checkoutAppliedVoucher.discount || 0));
    }
    if (voucherDiscount > 0) {
      voucherDesc = checkoutAppliedVoucher.description || `Mã ${checkoutAppliedVoucher.code} (-${formatVND(voucherDiscount)})`;
    }
  }

  // Tách bạch tuyệt đối: Tiền hàng của Shop (productPayable) KHÔNG BAO GIỜ cộng phí ship của SPX Express!
  const productPayable = Math.max(0, subtotal + protectorFee - voucherDiscount);
  const grandTotal = productPayable + shippingFee;
  const isDepositChosen = typeof selectedCheckoutPaymentMethod !== 'undefined' && selectedCheckoutPaymentMethod === 'DEPOSIT';
  const inStockDeposit = Math.min(productPayable, Math.round(productPayable * 0.3));
  const preOrderBaseDeposit = totalDepositRaw > 0 ? totalDepositRaw : Math.round(subtotal * 0.3);
  const preOrderAdjustedDeposit = Math.min(
    productPayable,
    Math.max(0, Math.round(preOrderBaseDeposit + (protectorFee * 0.3) - (voucherDiscount * 0.3)))
  );
  const depositAmount = hasPreOrder
    ? (isDepositChosen ? inStockDeposit : preOrderAdjustedDeposit)
    : (isDepositChosen ? inStockDeposit : 0);

  return {
    subtotal,
    shippingFee,
    shippingLabel,
    protectorFee,
    voucherDiscount,
    voucherDesc,
    productPayable,
    grandTotal,
    depositAmount,
    hasPreOrder
  };
}

function syncCheckoutPickupDateBounds() {
  const box = document.getElementById('checkoutPickupScheduleBox');
  const inp = document.getElementById('checkoutPickupDate');
  const isPickup = checkoutShippingMode === 'SHOWROOM_PICKUP';
  if (box) box.style.display = isPickup ? 'block' : 'none';
  if (inp) {
    const now = new Date();
    const toLocalIso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const minStr = toLocalIso(now);
    const maxD = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 7);
    const maxStr = toLocalIso(maxD);
    inp.min = minStr;
    inp.max = maxStr;
    if (!inp.value || inp.value < minStr || inp.value > maxStr) {
      inp.value = minStr;
    }
  }
}

function handleCheckoutAddonChange() {
  const shipEl = document.getElementById('checkoutShippingMode');
  const boxEl = document.getElementById('checkoutBoxProtectorCheck');
  if (shipEl) checkoutShippingMode = shipEl.value || 'SPX_STANDARD';
  if (checkoutShippingMode === 'BOX_SAVER') checkoutShippingMode = 'SPX_STANDARD';
  if (boxEl) checkoutBoxProtector = Boolean(boxEl.checked);
  syncCheckoutPickupDateBounds();
  renderCheckoutStep3();
}

function selectVoucherChip(code) {
  const input = document.getElementById('checkoutVoucherInput');
  if (input) {
    input.value = code;
    applyCheckoutVoucher();
  }
}

async function renderCheckoutVoucherChips() {
  const container = document.getElementById('checkoutVoucherChipsContainer');
  if (!container) return;

  const user = (api && api.getCurrentUser) ? api.getCurrentUser() : (typeof currentUser !== 'undefined' ? currentUser : null);
  const spent = typeof getCustomerDeliveredSpent === 'function' ? getCustomerDeliveredSpent() : 0;
  const vip = typeof getCustomerVipInfo === 'function' ? getCustomerVipInfo(spent) : { level: 1, label: 'Hạng Đồng' };

  let chipsHtml = '';

  // 1. Mã đặc quyền VIP theo cấp bậc tài khoản (tối đa 10%)
  if (user && vip.level >= 2) {
    const vipCode = `VIP${vip.level}`;
    const vipPct = vip.level === 2 ? 2 : (vip.level === 3 ? 4 : (vip.level === 4 ? 7 : 10));
    const isVipActive = checkoutAppliedVoucher && checkoutAppliedVoucher.code === vipCode;
    chipsHtml += `
      <button type="button" class="voucher-chip-btn vip-chip ${isVipActive ? 'active' : ''}" onclick="selectVoucherChip('${vipCode}')" title="Mã giảm giá đặc quyền ${vip.label} (Giảm ${vipPct}%)">
        <i class="fa-solid fa-crown" style="color:#d97706;"></i> ${vipCode} (${vip.label} -${vipPct}%)
      </button>
    `;
  }

  // 2. Lấy danh sách mã giảm giá do Admin tạo từ backend
  try {
    const res = await safeFetch('/api/coupons');
    const adminCoupons = (res && res.success && Array.isArray(res.data)) ? res.data : [];
    adminCoupons.slice(0, 4).forEach(c => {
      const isPct = c.discountType === 'percent';
      const label = isPct ? `-${c.discountValue}%` : `-${Math.round(c.discountValue / 1000)}k`;
      const isActive = checkoutAppliedVoucher && checkoutAppliedVoucher.code === c.code;
      chipsHtml += `
        <button type="button" class="voucher-chip-btn ${isActive ? 'active' : ''}" onclick="selectVoucherChip('${escapeHtml(c.code)}')" title="${escapeHtml(c.description || '')} (Đơn từ ${formatVND(c.minOrderAmount || 0)})">
          <i class="fa-solid fa-ticket" style="color:#2563eb;"></i> ${escapeHtml(c.code)} (${label})
        </button>
      `;
    });
  } catch (_) {}

  container.innerHTML = chipsHtml || `
    <span style="font-size:11.5px; color:#64748b; font-style:italic;">
      <i class="fa-solid fa-circle-info"></i> Nhập mã ưu đãi từ Showroom hoặc thăng hạng VIP để nhận thêm chiết khấu.
    </span>
  `;
}

async function applyCheckoutVoucher() {
  const input = document.getElementById('checkoutVoucherInput');
  const statusEl = document.getElementById('checkoutVoucherStatus');
  const rawCode = (input ? input.value : '').trim().toUpperCase();

  document.querySelectorAll('.voucher-chip-btn').forEach(btn => {
    btn.classList.toggle('active', btn.textContent.includes(rawCode) && rawCode.length > 0);
  });

  if (!rawCode) {
    checkoutAppliedVoucher = null;
    if (statusEl) {
      statusEl.style.color = '#64748b';
      statusEl.innerHTML = 'Chưa áp dụng mã ưu đãi nào.';
    }
    renderCheckoutStep3();
    return;
  }

  const totals = calculateCheckoutTotals();
  const user = (api && api.getCurrentUser) ? api.getCurrentUser() : (typeof currentUser !== 'undefined' ? currentUser : null);
  const phone = document.getElementById('checkoutPhone')?.value.trim() || user?.phone || localStorage.getItem('minigt_customer_phone') || '';
  const email = document.getElementById('checkoutEmail')?.value.trim() || user?.email || '';

  try {
    if (currentToken && typeof localStorage !== 'undefined' && !localStorage.getItem('minigt_token')) {
      localStorage.setItem('minigt_token', currentToken);
    }
    const headers = { 'Content-Type': 'application/json' };
    if (currentToken) headers['Authorization'] = `Bearer ${currentToken}`;
    const res = await safeFetch('/api/coupons/validate', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        code: rawCode,
        subtotal: totals.subtotal,
        user,
        phone,
        email
      })
    });

    if (res && res.success && res.data) {
      checkoutAppliedVoucher = res.data;
      if (res.data.code && input) {
        input.value = res.data.code;
      }
      const newTotals = calculateCheckoutTotals();
      if (statusEl) {
        statusEl.style.color = '#059669';
        statusEl.innerHTML = `<i class="fa-solid fa-circle-check"></i> Đã áp dụng mã <strong>${escapeHtml(res.data.code || rawCode)}</strong>: Giảm ngay <strong>${formatVND(newTotals.voucherDiscount)}</strong> (${escapeHtml(res.data.description || newTotals.voucherDesc)})`;
      }
      showToast(`Áp dụng mã ${res.data.code || rawCode} thành công! Giảm ${formatVND(newTotals.voucherDiscount)}`, 'success');
    } else {
      checkoutAppliedVoucher = null;
      const errMsg = res?.message || `Mã giảm giá "${rawCode}" không hợp lệ hoặc đã hết hạn!`;
      if (statusEl) {
        statusEl.style.color = '#dc2626';
        statusEl.innerHTML = `<i class="fa-solid fa-circle-xmark"></i> ${escapeHtml(errMsg)}`;
      }
      showToast(errMsg, 'error', 4500);
    }
  } catch (err) {
    checkoutAppliedVoucher = null;
    if (statusEl) {
      statusEl.style.color = '#dc2626';
      statusEl.innerHTML = `<i class="fa-solid fa-circle-xmark"></i> ${escapeHtml(err.message || 'Lỗi kiểm tra mã!')}`;
    }
    showToast(err.message || 'Lỗi kiểm tra mã ưu đãi!', 'error');
  }

  renderCheckoutStep3();
}
window.selectVoucherChip = selectVoucherChip;
window.applyCheckoutVoucher = applyCheckoutVoucher;
window.renderCheckoutVoucherChips = renderCheckoutVoucherChips;

let currentCheckoutAddressType = 'new';
let profileVnAddressSelector = null;
let checkoutVnAddressSelector = null;
let editShippingVnAddressSelector = null;
let checkoutStep2ConfirmedSnapshot = null;

function normalizeAddrTypeValue(val) {
  return String(val || '').trim().toLowerCase() === 'old' ? 'old' : 'new';
}
window.normalizeAddrTypeValue = normalizeAddrTypeValue;

function isValidVNPhoneClient(val) {
  return /^(0|\+?84)\d{8,10}$/.test(String(val || '').replace(/[\s.\-()]/g, ''));
}

function ensureCheckoutVnAddressSelector() {
  const mountEl = document.getElementById('checkoutVnAddressMount');
  if (!mountEl || typeof window.VNAddressSelector !== 'function') return null;
  if (!checkoutVnAddressSelector || !mountEl.querySelector('.vn-addr-selector')) {
    if (checkoutVnAddressSelector && typeof checkoutVnAddressSelector.destroy === 'function') {
      checkoutVnAddressSelector.destroy();
    }
    checkoutVnAddressSelector = new window.VNAddressSelector({
      containerEl: mountEl,
      prefix: 'checkout',
      onChange: (val) => {
        currentCheckoutAddressType = val.address_type === 'old' ? 'old' : 'new';
        const hiddenAddr = document.getElementById('checkoutAddress');
        if (hiddenAddr) hiddenAddr.value = val.address || '';
        saveCheckoutFormState();
      }
    });
  }
  return checkoutVnAddressSelector;
}

function handleCheckoutAddressTypeChange(type) {
  currentCheckoutAddressType = normalizeAddrTypeValue(type);
  const sel = ensureCheckoutVnAddressSelector();
  if (sel && sel.state && sel.state.address_type !== currentCheckoutAddressType) {
    sel.switchAddressType(currentCheckoutAddressType);
  }
  saveCheckoutFormState();
}

function handleAddressInputDebounced(val) {
  saveCheckoutFormState();
}

function handleProfileAddressTypeChange(type) {
  const nextType = normalizeAddrTypeValue(type);
  if (profileVnAddressSelector && profileVnAddressSelector.state.address_type !== nextType) {
    profileVnAddressSelector.switchAddressType(nextType);
  }
}

function handleEditShippingAddressTypeChange(type) {
  const nextType = normalizeAddrTypeValue(type);
  if (editShippingVnAddressSelector && editShippingVnAddressSelector.state.address_type !== nextType) {
    editShippingVnAddressSelector.switchAddressType(nextType);
  }
}

window.handleCheckoutAddressTypeChange = handleCheckoutAddressTypeChange;
window.handleAddressInputDebounced = handleAddressInputDebounced;
window.handleProfileAddressTypeChange = handleProfileAddressTypeChange;
window.handleEditShippingAddressTypeChange = handleEditShippingAddressTypeChange;

function saveCheckoutFormState() {
  const addrVal = checkoutVnAddressSelector ? checkoutVnAddressSelector.getValue() : null;
  const fullAddr = addrVal ? addrVal.address : (document.getElementById('checkoutAddress')?.value || '');
  const addrType = addrVal ? addrVal.address_type : normalizeAddrTypeValue(currentCheckoutAddressType);
  const hiddenAddr = document.getElementById('checkoutAddress');
  if (hiddenAddr && addrVal) hiddenAddr.value = fullAddr;

  const formState = {
    name: document.getElementById('checkoutName')?.value || '',
    phone: document.getElementById('checkoutPhone')?.value || '',
    email: document.getElementById('checkoutEmail')?.value || '',
    address: fullAddr,
    address_type: addrType,
    addressType: addrType,
    province_code: addrVal ? addrVal.province_code : null,
    province_name: addrVal ? addrVal.province_name : null,
    district_code: addrVal ? addrVal.district_code : null,
    district_name: addrVal ? addrVal.district_name : null,
    ward_code: addrVal ? addrVal.ward_code : null,
    ward_name: addrVal ? addrVal.ward_name : null,
    street_detail: addrVal ? addrVal.street_detail : '',
    note: document.getElementById('checkoutNote')?.value || ''
  };
  try {
    sessionStorage.setItem('minigt_checkout_info', JSON.stringify(formState));
  } catch (_) {}
}

function loadCheckoutFormState() {
  const sel = ensureCheckoutVnAddressSelector();
  let sessionData = null;
  try {
    const saved = sessionStorage.getItem('minigt_checkout_info');
    if (saved) sessionData = JSON.parse(saved);
  } catch (e) {
    console.warn('Không thể khôi phục form từ sessionStorage:', e);
  }

  const nameInput = document.getElementById('checkoutName');
  const emailInput = document.getElementById('checkoutEmail');
  const phoneInput = document.getElementById('checkoutPhone');
  const noteInput = document.getElementById('checkoutNote');
  const addressInput = document.getElementById('checkoutAddress');

  const source = Object.assign(
    {},
    currentUser ? {
      name: currentUser.fullName || '',
      phone: currentUser.phone || '',
      email: currentUser.email || '',
      note: currentUser.deliveryNote || '',
      address: currentUser.address || '',
      address_type: normalizeAddrTypeValue(currentUser.address_type ?? currentUser.addressType),
      province_code: currentUser.province_code ?? currentUser.provinceCode ?? null,
      province_name: currentUser.province_name ?? currentUser.provinceName ?? currentUser.city ?? null,
      district_code: currentUser.district_code ?? currentUser.districtCode ?? null,
      district_name: currentUser.district_name ?? currentUser.districtName ?? null,
      ward_code: currentUser.ward_code ?? currentUser.wardCode ?? null,
      ward_name: currentUser.ward_name ?? currentUser.wardName ?? null,
      street_detail: currentUser.street_detail ?? currentUser.streetDetail ?? ''
    } : {},
    sessionData && typeof sessionData === 'object' ? {
      ...(sessionData.name ? { name: sessionData.name } : {}),
      ...(sessionData.phone ? { phone: sessionData.phone } : {}),
      ...(sessionData.email ? { email: sessionData.email } : {}),
      ...(sessionData.note ? { note: sessionData.note } : {}),
      ...((sessionData.province_code || sessionData.address || sessionData.street_detail) ? {
        address: sessionData.address || '',
        address_type: normalizeAddrTypeValue(sessionData.address_type ?? sessionData.addressType),
        province_code: sessionData.province_code ?? sessionData.provinceCode ?? null,
        province_name: sessionData.province_name ?? sessionData.provinceName ?? null,
        district_code: sessionData.district_code ?? sessionData.districtCode ?? null,
        district_name: sessionData.district_name ?? sessionData.districtName ?? null,
        ward_code: sessionData.ward_code ?? sessionData.wardCode ?? null,
        ward_name: sessionData.ward_name ?? sessionData.wardName ?? null,
        street_detail: sessionData.street_detail ?? sessionData.streetDetail ?? ''
      } : {})
    } : {}
  );

  if (nameInput) nameInput.value = source.name || '';
  if (emailInput) emailInput.value = source.email || '';
  if (phoneInput) phoneInput.value = source.phone || '';
  if (noteInput) noteInput.value = source.note || '';
  if (addressInput) addressInput.value = source.address || '';
  currentCheckoutAddressType = normalizeAddrTypeValue(source.address_type);

  if (sel) {
    sel.setValue(source);
  }
}

function openCheckoutModal() {
  // YÊU CẦU BẮT BUỘC: Phải đăng nhập hợp lệ (cả User & Token) mới thanh toán được đơn hàng
  if (!isCustomerAuthenticated()) {
    showToast('Vui lòng đăng nhập tài khoản trước khi tiến hành thanh toán đơn hàng!', 'info');
    closeCartDrawer();
    openAuthModal('login');
    return;
  }

  if (cart.length === 0) {
    showToast('Giỏ hàng của bạn đang trống! Hãy chọn mô hình trước khi thanh toán.', 'error');
    return;
  }

  const selectedItems = cart.filter(it => it.selected !== false);
  if (selectedItems.length === 0) {
    showToast('Vui lòng tích chọn ít nhất 1 mô hình xe trong giỏ hàng để tiến hành mua hàng!', 'warning');
    return;
  }
  closeCartDrawer();
  const modal = document.getElementById('checkoutModal');
  if (modal) {
    currentCheckoutStep = 1;
    activeStep4OrderCode = null;
    checkoutStep2ConfirmedSnapshot = null;
    sessionStorage.removeItem('minigt_checkout_step');
    loadCheckoutFormState();

    const hasPreOrder = selectedItems.some(it => {
      const prod = (allProducts && allProducts.length ? allProducts : FALLBACK_PRODUCTS).find(p => (p.ProductId || p.id) == it.productId);
      return it.isPreOrder || (prod && String(prod.Status || prod.status || '').toLowerCase() === 'pre_order');
    });

    const modalTitle = document.getElementById('checkoutModalTitle');
    if (modalTitle) {
      modalTitle.innerHTML = hasPreOrder
        ? '<i class="fa-solid fa-shield-halved" style="color:var(--color-primary); margin-right:6px;"></i><span>MINI GT STORE • THANH TOÁN &amp; ĐẶT CỌC PRE-ORDER</span>'
        : '<i class="fa-solid fa-cart-shopping" style="color:var(--color-primary); margin-right:6px;"></i><span>MINI GT STORE • THANH TOÁN ĐƠN HÀNG SẴN KHO</span>';
    }

    const step1IndLabel = document.getElementById('step1IndicatorLabel');
    if (step1IndLabel) {
      step1IndLabel.textContent = hasPreOrder ? 'Giỏ Hàng & Cọc' : 'Kiểm Tra Đơn';
    }

    const step1Desc = document.querySelector('#checkoutStepPane1 .step-pane-desc');
    if (step1Desc) {
      step1Desc.textContent = hasPreOrder
        ? 'Xem lại danh sách mô hình diecast 1:64 và số tiền cọc cần thanh toán giữ mẫu giới hạn.'
        : 'Xem lại danh sách mô hình diecast 1:64 có sẵn trong kho và tổng tiền cần thanh toán 100%.';
    }

    goToCheckoutStep(1);
    modal.classList.add('active');
    document.body.classList.add('checkout-modal-open');
  }
}

function getCheckoutRecipientSnapshot() {
  const name = (document.getElementById('checkoutName')?.value || '').trim();
  const phone = (document.getElementById('checkoutPhone')?.value || '').trim();
  const email = (document.getElementById('checkoutEmail')?.value || '').trim();
  const sel = ensureCheckoutVnAddressSelector();
  const addrVal = sel ? sel.getValue() : {
    address_type: normalizeAddrTypeValue(currentCheckoutAddressType),
    province_code: null,
    district_code: null,
    ward_code: null,
    street_detail: '',
    address: (document.getElementById('checkoutAddress')?.value || '').trim()
  };
  return JSON.stringify({
    name,
    phone,
    email,
    address_type: addrVal.address_type,
    province_code: addrVal.province_code || '',
    district_code: addrVal.district_code || '',
    ward_code: addrVal.ward_code || '',
    street_detail: addrVal.street_detail || '',
    address: addrVal.address || ''
  });
}

function validateCheckoutStep2Fields() {
  const nameEl = document.getElementById('checkoutName');
  const phoneEl = document.getElementById('checkoutPhone');
  const emailEl = document.getElementById('checkoutEmail');
  const name = nameEl ? nameEl.value.trim() : '';
  const phone = phoneEl ? phoneEl.value.trim() : '';
  const email = emailEl ? emailEl.value.trim() : '';

  if (name.length < 2) {
    showToast('Vui lòng nhập họ và tên người nhận hợp lệ!', 'error');
    if (nameEl) nameEl.focus();
    return { valid: false };
  }
  if (!isValidVNPhoneClient(phone)) {
    showToast('Vui lòng nhập số điện thoại nhận hàng hợp lệ (10–11 chữ số)!', 'error');
    if (phoneEl) phoneEl.focus();
    return { valid: false };
  }

  const sel = ensureCheckoutVnAddressSelector();
  if (sel) {
    const check = sel.validate();
    if (!check.valid) {
      showToast(check.message || 'Vui lòng chọn đầy đủ địa chỉ nhận hàng!', 'error');
      if (check.firstInvalidEl && typeof check.firstInvalidEl.focus === 'function') {
        check.firstInvalidEl.focus();
      }
      return { valid: false };
    }
    const addrVal = sel.getValue();
    const hiddenAddr = document.getElementById('checkoutAddress');
    if (hiddenAddr) hiddenAddr.value = addrVal.address;
    return { valid: true, name, phone, email, addrVal };
  }

  const fallbackAddr = (document.getElementById('checkoutAddress')?.value || '').trim();
  if (!fallbackAddr) {
    showToast('Vui lòng điền đầy đủ địa chỉ nhận hàng!', 'error');
    return { valid: false };
  }
  return {
    valid: true,
    name,
    phone,
    email,
    addrVal: {
      address_type: normalizeAddrTypeValue(currentCheckoutAddressType),
      addressType: normalizeAddrTypeValue(currentCheckoutAddressType).toUpperCase(),
      isOldAddress: normalizeAddrTypeValue(currentCheckoutAddressType) === 'old',
      address: fallbackAddr
    }
  };
}

function hasCheckoutRecipientDiff(check) {
  if (!isCustomerAuthenticated() || !currentUser || !check) return false;
  const curAddrType = normalizeAddrTypeValue(currentUser.address_type ?? currentUser.addressType);
  return (
    String(currentUser.fullName || '').trim() !== check.name ||
    String(currentUser.phone || '').trim() !== check.phone ||
    curAddrType !== check.addrVal.address_type ||
    String(currentUser.province_code ?? currentUser.provinceCode ?? '') !== String(check.addrVal.province_code || '') ||
    String(currentUser.district_code ?? currentUser.districtCode ?? '') !== String(check.addrVal.district_code || '') ||
    String(currentUser.ward_code ?? currentUser.wardCode ?? '') !== String(check.addrVal.ward_code || '') ||
    String(currentUser.street_detail ?? currentUser.streetDetail ?? '').trim() !== String(check.addrVal.street_detail || '').trim() ||
    String(currentUser.address || '').trim() !== String(check.addrVal.address || '').trim()
  );
}

function openCheckoutConfirmInfoModal() {
  const check = validateCheckoutStep2Fields();
  if (!check.valid) return false;
  saveCheckoutFormState();

  const modal = document.getElementById('checkoutConfirmInfoModal');
  if (!modal) {
    checkoutStep2ConfirmedSnapshot = getCheckoutRecipientSnapshot();
    goToCheckoutStep(3);
    return true;
  }

  const nameEl = document.getElementById('confirmRecipientName');
  const phoneEl = document.getElementById('confirmRecipientPhone');
  const addrEl = document.getElementById('confirmRecipientAddress');
  const badgeEl = document.getElementById('confirmAddressTypeBadge');
  const noteRow = document.getElementById('confirmRecipientNoteRow');
  const noteEl = document.getElementById('confirmRecipientNote');
  const syncNoteEl = document.getElementById('confirmProfileSyncNote');
  const checkoutNote = (document.getElementById('checkoutNote')?.value || '').trim();

  if (nameEl) nameEl.textContent = check.name;
  if (phoneEl) phoneEl.textContent = check.phone;
  if (addrEl) addrEl.textContent = check.addrVal.address;
  if (badgeEl) {
    const isOld = check.addrVal.address_type === 'old';
    badgeEl.textContent = isOld ? '(Địa chỉ CŨ)' : '(Địa chỉ MỚI)';
    badgeEl.className = `checkout-addr-badge ${isOld ? 'is-old' : 'is-new'}`;
  }
  if (noteRow && noteEl) {
    if (checkoutNote) {
      noteEl.textContent = checkoutNote;
      noteRow.style.display = 'flex';
    } else {
      noteRow.style.display = 'none';
    }
  }
  if (syncNoteEl) {
    syncNoteEl.style.display = hasCheckoutRecipientDiff(check) ? 'flex' : 'none';
  }

  modal.classList.add('active');
  return true;
}
window.openCheckoutConfirmInfoModal = openCheckoutConfirmInfoModal;

function cancelCheckoutConfirmModal() {
  closeModal('checkoutConfirmInfoModal');
  if (currentCheckoutStep !== 2) {
    goToCheckoutStep(2);
  }
  setTimeout(() => {
    document.getElementById('checkoutName')?.focus();
  }, 80);
}
window.cancelCheckoutConfirmModal = cancelCheckoutConfirmModal;

async function confirmCheckoutStep2AndProceed() {
  const check = validateCheckoutStep2Fields();
  if (!check.valid) {
    closeModal('checkoutConfirmInfoModal');
    return;
  }

  const btnConfirm = document.getElementById('btnProceedConfirmCheckoutInfo');
  const originalLabel = btnConfirm ? btnConfirm.innerHTML : '';
  if (btnConfirm) {
    btnConfirm.disabled = true;
    btnConfirm.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Đang đồng bộ...';
  }

  try {
    if (isCustomerAuthenticated() && currentUser) {
      const changed = hasCheckoutRecipientDiff(check);

      if (changed) {
        const headers = { 'Content-Type': 'application/json' };
        if (currentToken) headers['Authorization'] = `Bearer ${currentToken}`;
        const res = await safeFetch('/api/auth/profile', {
          method: 'PUT',
          headers,
          body: JSON.stringify({
            userId: currentUser.userId || currentUser.id,
            email: currentUser.email,
            fullName: check.name,
            phone: check.phone,
            address: check.addrVal.address,
            address_type: check.addrVal.address_type,
            addressType: check.addrVal.address_type,
            province_code: check.addrVal.province_code,
            province_name: check.addrVal.province_name,
            district_code: check.addrVal.district_code,
            district_name: check.addrVal.district_name,
            ward_code: check.addrVal.ward_code,
            ward_name: check.addrVal.ward_name,
            street_detail: check.addrVal.street_detail,
            city: check.addrVal.province_name || currentUser.city || ''
          })
        });

        if (res && res.success) {
          const updatedUser = res.user || res.data || {};
          currentUser = Object.assign({}, currentUser, updatedUser, {
            fullName: check.name,
            phone: check.phone,
            address: check.addrVal.address,
            address_type: check.addrVal.address_type,
            addressType: check.addrVal.address_type,
            isOldAddress: check.addrVal.address_type === 'old',
            isProfileIncomplete: false,
            province_code: check.addrVal.province_code,
            provinceCode: check.addrVal.province_code,
            province_name: check.addrVal.province_name,
            provinceName: check.addrVal.province_name,
            district_code: check.addrVal.district_code,
            districtCode: check.addrVal.district_code,
            district_name: check.addrVal.district_name,
            districtName: check.addrVal.district_name,
            ward_code: check.addrVal.ward_code,
            wardCode: check.addrVal.ward_code,
            ward_name: check.addrVal.ward_name,
            wardName: check.addrVal.ward_name,
            street_detail: check.addrVal.street_detail,
            streetDetail: check.addrVal.street_detail,
            city: check.addrVal.province_name || currentUser.city || ''
          });
          if (res.token) {
            currentToken = res.token;
            if (api && api.setAuthSession) api.setAuthSession(res.token, currentUser);
          } else {
            try { localStorage.setItem('minigt_user', JSON.stringify(currentUser)); } catch (_) {}
          }
          if (typeof updateUserHeaderUI === 'function') updateUserHeaderUI();
          showToast('Đã cập nhật thông tin nhận hàng mới thành công', 'success');
        }
      }
    }
  } catch (err) {
    console.warn('[Checkout Confirm Profile Sync]:', err?.message || err);
  } finally {
    if (btnConfirm) {
      btnConfirm.disabled = false;
      btnConfirm.innerHTML = originalLabel;
    }
  }

  saveCheckoutFormState();
  checkoutStep2ConfirmedSnapshot = getCheckoutRecipientSnapshot();
  closeModal('checkoutConfirmInfoModal');
  goToCheckoutStep(3);
}
window.confirmCheckoutStep2AndProceed = confirmCheckoutStep2AndProceed;

function goToCheckoutStep(step) {
  if (!Number.isInteger(step) || step < 1 || step > 4) return;

  // Khi đơn hàng vừa thanh toán thành công (Step 4), nếu khách bấm quay lại thì thông báo hoàn tất
  if (currentCheckoutStep === 4 && step < 4 && activeStep4OrderCode) {
    closeModal('checkoutModal');
    showToast('Đơn hàng đã được đặt thành công. Bạn có thể tiếp tục chọn mô hình mới!', 'info');
    return;
  }

  // Chỉ kiểm tra giỏ hàng rỗng ở Bước 2 & Bước 3. Bước 4 là màn hình Cảm ơn & VietQR thanh toán hoàn tất đơn, tuyệt đối không được chặn giỏ hàng rỗng!
  if ((step === 2 || step === 3) && cart.length === 0) {
    showToast('Giỏ hàng của bạn đang trống! Hãy chọn mô hình trước khi thanh toán.', 'error');
    return;
  }

  if (step === 2) {
    ensureCheckoutVnAddressSelector();
  }

  if (step === 3) {
    const check = validateCheckoutStep2Fields();
    if (!check.valid) {
      if (currentCheckoutStep !== 2) {
        goToCheckoutStep(2);
      }
      return;
    }
    const currentSnapshot = getCheckoutRecipientSnapshot();
    if (checkoutStep2ConfirmedSnapshot !== currentSnapshot) {
      if (currentCheckoutStep !== 2) {
        goToCheckoutStep(2);
      }
      openCheckoutConfirmInfoModal();
      return;
    }
    // Cập nhật thông tin tóm tắt bước 3
    const nameEl = document.getElementById('reviewRecipientName');
    const phoneEl = document.getElementById('reviewRecipientPhone');
    const addrEl = document.getElementById('reviewRecipientAddress');
    if (nameEl) nameEl.textContent = check.name;
    if (phoneEl) phoneEl.textContent = check.phone;
    if (addrEl) addrEl.textContent = check.addrVal.address;
  }

  currentCheckoutStep = step;
  sessionStorage.setItem('minigt_checkout_step', step.toString());

  // Cập nhật trạng thái các Step Indicator và Line
  for (let i = 1; i <= 4; i++) {
    const ind = document.getElementById(`stepIndicator${i}`);
    const line = document.getElementById(`stepLine${i}`);
    const pane = document.getElementById(`checkoutStepPane${i}`);

    if (ind) {
      ind.classList.remove('active', 'completed', 'is-success-finish');
      const circle = ind.querySelector('.step-circle');
      if (i === step) {
        ind.classList.add('active');
        if (i === 4) {
          ind.classList.add('is-success-finish');
          if (circle) circle.innerHTML = '<i class="fa-solid fa-check"></i>';
        } else if (circle) {
          circle.textContent = i;
        }
      } else if (i < step) {
        ind.classList.add('completed');
        if (circle) circle.innerHTML = `<i class="fa-solid fa-check" style="font-size:11px;"></i>`;
      } else if (circle) {
        circle.textContent = i;
      }
    }

    if (line) {
      line.classList.toggle('active', i < step);
    }

    if (pane) {
      pane.style.display = (i === step) ? 'block' : 'none';
    }
  }

  // Render nội dung tương ứng theo bước
  if (step === 1) {
    renderCheckoutStep1();
  } else if (step === 3) {
    renderCheckoutVoucherChips();
    renderCheckoutStep3();
  }

  const checkoutContainer = document.querySelector('#checkoutModal .checkout-stepper-container');
  if (checkoutContainer) checkoutContainer.scrollTo({ top: 0, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
}

function renderCheckoutStep1() {
  const listEl = document.getElementById('checkoutStep1ItemList');
  const summaryEl = document.getElementById('checkoutStep1SummaryBox');
  if (!listEl || !summaryEl) return;

  const isEn = typeof currentSiteLang !== 'undefined' && currentSiteLang === 'en';
  const selectedItems = cart.filter(it => it.selected !== false);

  if (selectedItems.length === 0) {
    listEl.innerHTML = `
      <div style="text-align:center; padding:36px 16px; color:#64748b;">
        <div style="font-size:42px; color:#cbd5e1; margin-bottom:10px;"><i class="fa-solid fa-cart-shopping"></i></div>
        <strong style="font-size:15px; color:#0f172a; display:block; margin-bottom:4px;">Chưa chọn mẫu xe nào để mua hàng</strong>
        <p style="font-size:12px; margin:0 0 16px; color:#64748b;">Vui lòng mở giỏ hàng và tích chọn các mô hình xe bạn muốn mua.</p>
        <button type="button" class="btn btn-primary btn-sm" onclick="closeModal('checkoutModal'); openCartDrawer();">
          <i class="fa-solid fa-cart-plus" style="margin-right:4px;"></i> Mở giỏ hàng chọn xe ➔
        </button>
      </div>
    `;
    summaryEl.innerHTML = '';
    return;
  }

  const hasPreOrder = selectedItems.some(it => {
    const prod = (allProducts && allProducts.length ? allProducts : FALLBACK_PRODUCTS).find(p => (p.ProductId || p.id) == it.productId);
    return it.isPreOrder || (prod && String(prod.Status || prod.status || '').toLowerCase() === 'pre_order');
  });

  const step1Desc = document.querySelector('#checkoutStepPane1 .step-pane-desc');
  if (step1Desc) {
    step1Desc.textContent = hasPreOrder
      ? 'Xem lại danh sách mô hình diecast 1:64 và số tiền cọc cần thanh toán giữ mẫu giới hạn.'
      : 'Xem lại danh sách mô hình diecast 1:64 có sẵn trong kho và tổng tiền cần thanh toán 100%.';
  }

  const modalTitle = document.getElementById('checkoutModalTitle');
  if (modalTitle) {
    modalTitle.innerHTML = hasPreOrder
      ? '<i class="fa-solid fa-shield-halved" style="color:var(--color-primary); margin-right:6px;"></i><span>MINI GT STORE • THANH TOÁN &amp; ĐẶT CỌC PRE-ORDER</span>'
      : '<i class="fa-solid fa-cart-shopping" style="color:var(--color-primary); margin-right:6px;"></i><span>MINI GT STORE • THANH TOÁN ĐƠN HÀNG SẴN KHO</span>';
  }

  const totals = calculateCheckoutTotals();

  listEl.innerHTML = selectedItems.map((it) => {
    const prod = (allProducts && allProducts.length ? allProducts : FALLBACK_PRODUCTS).find(p => (p.ProductId || p.id) == it.productId);
    const pricing = prod ? getProductBoxCardPricing(prod) : {
      packagingType: it.packagingType || 'both',
      discountPercent: it.discountPercent || 0,
      priceBox: it.priceBox || it.price || 350000,
      priceCard: it.priceCard || ((it.price || 350000) + 60000),
      finalPriceBox: it.finalPriceBox || it.price || 350000,
      finalPriceCard: it.finalPriceCard || ((it.price || 350000) + 60000)
    };
    const pack = it.packType || 'box';
    const unitPrice = pack === 'card' ? pricing.finalPriceCard : pricing.finalPriceBox;
    const origPrice = pack === 'card' ? pricing.priceCard : pricing.priceBox;
    it.price = unitPrice;

    // CHỈ tính tiền cọc nếu sản phẩm THỰC SỰ là xe Pre-Order, hàng có sẵn (IN_STOCK) tiền cọc luôn là 0đ!
    const isRealPreOrder = Boolean(it.isPreOrder || (prod && String(prod.Status || prod.status || '').toLowerCase() === 'pre_order'));
    it.isPreOrder = isRealPreOrder;
    it.depositAmount = isRealPreOrder ? Math.round(unitPrice * 0.3) : 0;
    const isPreOrder = isRealPreOrder;

    const boxDisabled = pricing.packagingType === 'card_only' || (!isPreOrder && (pricing.stockBox ?? 0) <= 0);
    const cardDisabled = pricing.packagingType === 'box_only' || (!isPreOrder && (pricing.stockCard ?? 0) <= 0);

    const cardImg = prod ? (prod.cardImageUrl || prod.CardImageUrl) : null;
    const boxGallery = prod ? getProductGalleryImages(prod) : [];
    const boxImg = boxGallery[0] || (prod ? (prod.ImageUrl || prod.image) : null);
    let itemImg = '';
    if (pack === 'card' && cardImg) {
      itemImg = resolveStorefrontImageUrl(cardImg);
    } else if (pack === 'box' && boxImg) {
      itemImg = resolveStorefrontImageUrl(boxImg);
    } else if (it.imageUrl) {
      itemImg = resolveStorefrontImageUrl(it.imageUrl);
    } else {
      itemImg = resolveStorefrontImageUrl(boxImg || 'image/hero-banner.jpg');
    }

    return `
      <div style="display:flex; align-items:center; gap:12px; padding:12px 0; border-bottom:1px solid #f1f5f9;">
        <img src="${escapeHtml(itemImg)}" alt="${escapeHtml(it.name)}" style="width:58px; height:${pack === 'card' && cardImg ? '68px' : '58px'}; object-fit:contain; border-radius:8px; background:#f8fafc; border:1.5px solid #e2e8f0; padding:2px; flex-shrink:0;" onerror="this.onerror=null; this.src='image/hero-banner.jpg';">
        <div style="flex:1; min-width:0;">
          <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap; margin-bottom:3px;">
            <span class="pack-badge ${pack === 'card' ? 'pack-card' : 'pack-box'}">${pack === 'card' ? '<i class="fa-solid fa-shield-halved"></i> VỈ CARD BLISTER' : '<i class="fa-solid fa-cube"></i> HỘP GIẤY BOX'}</span>
            ${isPreOrder ? `<span style="font-size:10px; background:#fff1f1; color:#dc2626; padding:1px 5px; border-radius:3px; font-weight:800;">CỌC TRƯỚC</span>` : `<span style="font-size:10px; background:#ecfdf5; color:#059669; padding:1px 5px; border-radius:3px; font-weight:700;">CÓ SẴN (100%)</span>`}
          </div>
          <div style="font-weight:700; font-size:13px; color:var(--color-navy); line-height:1.3; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${escapeHtml(it.name)}</div>
          
          <div class="cart-pack-switch" style="margin:5px 0;">
            <button type="button" class="cart-pack-btn is-box ${pack === 'box' ? 'active' : ''}" ${boxDisabled ? `disabled title="${pricing.packagingType === 'card_only' ? 'Chỉ có bản Card' : 'Hết hàng Bản Box'}"` : ''} onclick="switchCartItemPackaging(${it.productId}, '${pack}', 'box'); renderCheckoutStep1();">
              <i class="fa-solid fa-cube"></i> Box (${formatVND(pricing.finalPriceBox)}) ${pack === 'box' ? '<i class="fa-solid fa-check" style="margin-left:2px; font-size:10px;"></i>' : ''}
            </button>
            <button type="button" class="cart-pack-btn is-card ${pack === 'card' ? 'active' : ''}" ${cardDisabled ? `disabled title="${pricing.packagingType === 'box_only' ? 'Chỉ có bản Box' : 'Hết hàng Bản Card'}"` : ''} onclick="switchCartItemPackaging(${it.productId}, '${pack}', 'card'); renderCheckoutStep1();">
              <i class="fa-solid fa-shield-halved"></i> Card (${formatVND(pricing.finalPriceCard)}) ${pack === 'card' ? '<i class="fa-solid fa-check" style="margin-left:2px; font-size:10px;"></i>' : ''}
            </button>
          </div>

          <div style="display:flex; align-items:center; gap:6px; margin-top:2px; font-size:11.5px; color:#64748b; flex-wrap:wrap;">
            <span>Đơn giá: <strong style="color:#0f172a;">${formatVND(unitPrice)}</strong></span>
            ${pricing.discountPercent > 0 && origPrice > unitPrice ? `<del style="color:#94a3b8;">${formatVND(origPrice)}</del> <span style="color:#e11d48; font-weight:700;">(-${pricing.discountPercent}%)</span>` : ''}
          </div>
        </div>
        <div style="display:flex; align-items:center; gap:6px;">
          <button type="button" class="btn btn-sm btn-outline" style="padding:2px 8px; font-size:11px;" onclick="changeCartQty(${it.productId}, -1, '${pack}'); renderCheckoutStep1();">-</button>
          <span style="font-weight:800; font-size:12px; min-width:18px; text-align:center;">${it.quantity}</span>
          <button type="button" class="btn btn-sm btn-outline" style="padding:2px 8px; font-size:11px;" onclick="changeCartQty(${it.productId}, 1, '${pack}'); renderCheckoutStep1();">+</button>
        </div>
        <div style="text-align:right; min-width:85px;">
          <strong style="color:var(--color-primary); font-size:13.5px;">${formatVND(unitPrice * it.quantity)}</strong>
        </div>
      </div>
    `;
  }).join('');

  const recalcTotals = calculateCheckoutTotals();
  const isStep1Pickup = checkoutShippingMode === 'SHOWROOM_PICKUP';
  summaryEl.innerHTML = `
    <div style="background:#f8fafc; border-radius:10px; padding:12px 14px; margin-top:12px; border:1px solid #e2e8f0; font-size:12.5px;">
      <div style="display:flex; justify-content:space-between; margin-bottom:5px;">
        <span style="color:#64748b;">${isEn ? `Product Subtotal (${selectedItems.length} items):` : `Tiền hàng thanh toán cho Shop (${selectedItems.length} mẫu):`}</span>
        <strong style="color:var(--color-navy);">${formatVND(recalcTotals.productPayable)}</strong>
      </div>
      <div style="display:flex; justify-content:space-between; margin-bottom:5px;">
        <span style="color:#64748b;"><i class="fa-solid ${isStep1Pickup ? 'fa-store' : 'fa-truck-fast'}" style="color:#ea580c; margin-right:4px;"></i> ${isStep1Pickup ? (isEn ? 'Showroom Pickup (Bien Hoa):' : 'Nhận trực tiếp tại Showroom Biên Hòa:') : (isEn ? 'SPX Express Shipping (paid to courier):' : 'Phí vận chuyển (của đơn vị SPX Express):')}</span>
        <strong style="color:#059669;">${recalcTotals.shippingFee === 0 ? '0đ (Miễn phí)' : formatVND(recalcTotals.shippingFee)}</strong>
      </div>
      <div style="display:flex; justify-content:space-between; margin-top:8px; border-top:1px dashed #cbd5e1; padding-top:8px; font-size:14px; font-weight:800;">
        <span style="color:var(--color-navy);">${isEn ? 'Estimated Order Total:' : (isStep1Pickup ? 'Tổng giá trị đơn (Nhận tại Showroom):' : 'Tổng giá trị đơn (Hàng + Ship SPX):')}</span>
        <span style="color:var(--color-primary);">${formatVND(recalcTotals.grandTotal)}</span>
      </div>
      ${hasPreOrder ? `
        <div style="margin-top:8px; padding:8px 10px; background:#fff1f1; border-radius:6px; font-size:12px; color:#b91c1c; display:flex; justify-content:space-between; align-items:center;">
          <span><strong>${isEn ? '30% Pre-Order Deposit (on product only):' : 'Cọc giữ suất 30% (chỉ tính trên tiền hàng):'}</strong></span>
          <span style="font-size:14px; font-weight:800;">${formatVND(recalcTotals.depositAmount)}</span>
        </div>
      ` : `
        <div style="margin-top:8px; padding:8px 10px; background:#ecfdf5; border-radius:6px; font-size:12px; color:#047857; display:flex; justify-content:space-between; align-items:center;">
          <span><strong>${isEn ? 'Order Type:' : 'Loại đơn hàng:'}</strong></span>
          <span style="font-weight:700;"><i class="fa-solid fa-circle-check"></i> Hàng có sẵn nguyên seal (Hỗ trợ Cọc 30% / CK Full)</span>
        </div>
      `}
    </div>
  `;
}

function validateStep2AndProceed() {
  const check = validateCheckoutStep2Fields();
  if (!check.valid) return;
  saveCheckoutFormState();
  openCheckoutConfirmInfoModal();
}

function getOrderGoodsSpent(o) {
  if (!o || typeof o !== 'object') return 0;
  const total = Number(o.total ?? o.totalAmount ?? o.Total ?? o.TotalAmount ?? 0);
  const ship = Number(o.shippingFee ?? o.ShippingFee ?? o.shippingfee ?? 0);
  return Math.max(0, total - ship);
}
window.getOrderGoodsSpent = getOrderGoodsSpent;

function getCustomerDeliveredSpent() {
  const user = (api && api.getCurrentUser) ? api.getCurrentUser() : (typeof currentUser !== 'undefined' ? currentUser : null);
  if (!user) return 0;

  let spent = 0;
  try {
    const uid = Number(user.userId || user.id || 0);
    const userEmail = String(user.email || user.Email || '').trim().toLowerCase();
    // Chỉ tính trên myOrdersCache của chính phiên tài khoản này (hoặc các đơn trong sharedOrders có đúng UserId của tài khoản này)
    const allOrders = (api && api.getSharedOrders) ? api.getSharedOrders() : [];
    const pool = (Array.isArray(myOrdersCache) && myOrdersCache.length > 0) ? myOrdersCache : allOrders;

    const myOrders = pool.filter(o => {
      const st = String(o.status || o.Status || '').toUpperCase();
      // CHỈ TÍNH KHI ĐƠN ĐÃ GIAO THÀNH CÔNG VÀ KHÁCH ĐÃ NHẬN ĐƯỢC HÀNG (DELIVERED)
      if (st !== 'DELIVERED') return false;

      const oUid = Number(o.userId || o.UserId || (o.customer && (o.customer.userId || o.customer.id)) || 0);
      // Nếu đơn hàng có gắn UserId của tài khoản khác -> loại bỏ ngay lập tức!
      if (oUid > 0 && uid > 0) {
        return oUid === uid;
      }
      if (oUid > 0 && uid > 0 && oUid !== uid) {
        return false;
      }
      const oEmail = String(o.email || o.Email || (o.customer && o.customer.email) || '').trim().toLowerCase();
      return Boolean(!oUid && userEmail && oEmail && userEmail === oEmail);
    });

    spent = myOrders.reduce((sum, o) => sum + getOrderGoodsSpent(o), 0);
  } catch (_) {}

  // Lấy chi tiêu thực tế từ các đơn đã giao thành công được server xác nhận cho đúng UserId hiện tại
  if (user.deliveredSpent != null && Number(user.deliveredSpent) > spent) {
    spent = Number(user.deliveredSpent);
  }
  if (user.totalSpent != null && Number(user.totalSpent) > spent) {
    spent = Number(user.totalSpent);
  }

  return spent;
}
window.getCustomerDeliveredSpent = getCustomerDeliveredSpent;

function isCustomerCodEligible() {
  const user = (api && api.getCurrentUser) ? api.getCurrentUser() : (typeof currentUser !== 'undefined' ? currentUser : null);
  if (!user) return false;
  const spent = getCustomerDeliveredSpent();
  const vip = getCustomerVipInfo(spent);
  // BẮT BUỘC: Chỉ mở cho thành viên từ VIP Bạch Kim trở lên (tích lũy tiền hàng > 1.000.000đ)
  return vip.level >= 4 && spent > 1000000;
}
window.isCustomerCodEligible = isCustomerCodEligible;

function handlePaymentMethodChange(val) {
  const selectedItems = cart.filter(it => it.selected !== false);
  const hasPreOrder = selectedItems.some(it => {
    const prod = (allProducts && allProducts.length ? allProducts : FALLBACK_PRODUCTS).find(p => (p.ProductId || p.id) == it.productId);
    return it.isPreOrder || (prod && String(prod.Status || prod.status || '').toLowerCase() === 'pre_order');
  });

  if (hasPreOrder && val !== 'DEPOSIT' && val !== 'VIETQR_PAYOS') {
    showToast('Đơn hàng có mô hình Pre-Order áp dụng phương thức Đặt cọc giữ mẫu (MB Bank hoặc PayOS VietQR)!', 'warning', 'Chỉ cọc Pre-Order');
    selectedCheckoutPaymentMethod = 'VIETQR_PAYOS';
    val = 'VIETQR_PAYOS';
    const payosRadio = document.querySelector('input[name="checkoutPaymentMethod"][value="VIETQR_PAYOS"]');
    if (payosRadio) payosRadio.checked = true;
  } else if (val === 'COD') {
    if (!isCustomerCodEligible()) {
      const deliveredSpent = getCustomerDeliveredSpent();
      const vip = getCustomerVipInfo(deliveredSpent);
      showToast(`Phương thức Ship COD 100% đang bị khóa để chống bom đơn! Chỉ áp dụng cho tài khoản từ VIP Bạch Kim trở lên (đã mua & nhận hàng trên 1.000.000đ). Cấp hiện tại của bạn: ${vip.label} (Đã tích lũy: ${formatVND(deliveredSpent)} / 1.000.000đ). Vui lòng chọn Thanh toán PayOS VietQR Full hoặc Đặt cọc 30%!`, 'warning', 5000);
      const fallbackRadio = document.querySelector('input[name="checkoutPaymentMethod"][value="VIETQR_PAYOS"]');
      if (fallbackRadio) fallbackRadio.checked = true;
      selectedCheckoutPaymentMethod = 'VIETQR_PAYOS';
      renderCheckoutStep3();
      return;
    } else {
      selectedCheckoutPaymentMethod = 'COD';
    }
  } else if (val === 'VIETQR_PAYOS') {
    selectedCheckoutPaymentMethod = 'VIETQR_PAYOS';
  } else if (val === 'DEPOSIT') {
    selectedCheckoutPaymentMethod = 'DEPOSIT';
  } else {
    selectedCheckoutPaymentMethod = (val === 'FULL_TRANSFER') ? 'BANK_TRANSFER' : val;
  }

  const optCod = document.getElementById('payOptCod');
  const optDeposit = document.getElementById('payOptDeposit');
  const optFull = document.getElementById('payOptFull');
  const optPayOS = document.getElementById('payOptPayOS');

  [optCod, optDeposit, optFull, optPayOS].forEach(el => {
    if (el) {
      el.classList.remove('active');
      el.style.borderColor = '#cbd5e1';
      el.style.background = '#f8fafc';
    }
  });

  let activeEl = optPayOS;
  if (selectedCheckoutPaymentMethod === 'COD') activeEl = optCod;
  else if (selectedCheckoutPaymentMethod === 'DEPOSIT') activeEl = optDeposit;
  else if (selectedCheckoutPaymentMethod === 'BANK_TRANSFER') activeEl = optFull;
  else if (selectedCheckoutPaymentMethod === 'VIETQR_PAYOS') activeEl = optPayOS;

  if (activeEl) {
    activeEl.classList.add('active');
    activeEl.style.borderColor = (selectedCheckoutPaymentMethod === 'VIETQR_PAYOS') ? '#0284c7' : 'var(--color-primary)';
    activeEl.style.background = (selectedCheckoutPaymentMethod === 'VIETQR_PAYOS') ? '#f0f9ff' : '#fff7f7';
  }

  renderCheckoutStep3();
}

function renderCheckoutStep3() {
  const summaryEl = document.getElementById('checkoutStep3SummaryBox');
  if (!summaryEl) return;

  const rawFee = Number(storeSettings?.shipping_fee);
  const syncedShipFee = Number.isFinite(rawFee) && rawFee >= 0 ? rawFee : 11000;
  const spxOptEl = document.getElementById('checkoutShippingOptionSpx');
  if (spxOptEl) {
    spxOptEl.textContent = syncedShipFee > 0
      ? `Giao tận nơi SPX Express (${formatVND(syncedShipFee)})`
      : 'Giao tận nơi SPX Express (Miễn phí 0đ)';
  }
  syncCheckoutPickupDateBounds();

  const selectedItems = cart.filter(it => it.selected !== false);
  const hasPreOrder = selectedItems.some(it => {
    const prod = (allProducts && allProducts.length ? allProducts : FALLBACK_PRODUCTS).find(p => (p.ProductId || p.id) == it.productId);
    return it.isPreOrder || (prod && String(prod.Status || prod.status || '').toLowerCase() === 'pre_order');
  });

  const optCod = document.getElementById('payOptCod');
  const optDeposit = document.getElementById('payOptDeposit');
  const optFull = document.getElementById('payOptFull');
  const optPayOS = document.getElementById('payOptPayOS');

  const deliveredSpent = getCustomerDeliveredSpent();
  const vip = getCustomerVipInfo(deliveredSpent);
  const isCodEligible = isCustomerCodEligible();

  const codRadio = document.querySelector('input[name="checkoutPaymentMethod"][value="COD"]') || document.getElementById('checkoutPaymentCodRadio');
  const codBadge = document.getElementById('payOptCodBadge');
  const codDesc = document.getElementById('payOptCodDesc');
  const codProgressText = document.getElementById('payOptCodProgressText');
  const codTooltip = document.getElementById('payOptCodLockTooltip');

  if (selectedCheckoutPaymentMethod === 'BANK_TRANSFER' || selectedCheckoutPaymentMethod === 'FULL_TRANSFER') {
    selectedCheckoutPaymentMethod = 'VIETQR_PAYOS';
    const payosRadio = document.querySelector('input[name="checkoutPaymentMethod"][value="VIETQR_PAYOS"]');
    if (payosRadio) payosRadio.checked = true;
  }

  let preNotice = document.getElementById('preOrderPaymentNoticeInStep3');
  if (hasPreOrder) {
    if (selectedCheckoutPaymentMethod !== 'DEPOSIT' && selectedCheckoutPaymentMethod !== 'VIETQR_PAYOS') {
      selectedCheckoutPaymentMethod = 'VIETQR_PAYOS';
      const payosRadio = document.querySelector('input[name="checkoutPaymentMethod"][value="VIETQR_PAYOS"]');
      if (payosRadio) payosRadio.checked = true;
    }
    if (optCod) optCod.style.display = 'none';
    if (optFull) optFull.style.display = 'none';
    if (optDeposit) {
      optDeposit.style.display = 'flex';
      const depTitle = optDeposit.querySelector('.opt-title');
      const depBadge = optDeposit.querySelector('.opt-header span');
      const depDesc = optDeposit.querySelector('.opt-desc');
      if (depTitle) depTitle.innerHTML = '<i class="fa-solid fa-bolt" style="color:#dc2626; margin-right:4px;"></i> Đặt cọc giữ mẫu (VietQR PayOS Tự Động)';
      if (depBadge) {
        depBadge.innerHTML = '<i class="fa-solid fa-bolt" style="margin-right:3px;"></i> Khuyên Dùng Pre-Order • Tự Động Duyệt';
        depBadge.style.background = '#dc2626';
      }
      if (depDesc) {
        depDesc.innerHTML = (checkoutShippingMode === 'SHOWROOM_PICKUP')
          ? 'Quét mã VietQR chuyển cọc 30% giữ slot xe giới hạn. Hệ thống tự động xác nhận &amp; duyệt đơn ngay tức thì. Số tiền còn lại thanh toán trực tiếp tại Showroom Biên Hòa khi xe về.'
          : 'Quét mã VietQR chuyển cọc 30% giữ slot xe giới hạn. Hệ thống tự động xác nhận &amp; duyệt đơn ngay tức thì. Số tiền còn lại thanh toán COD khi nhận xe.';
      }
    }
    if (optPayOS) optPayOS.style.display = 'flex';

    if (!preNotice && optPayOS && optPayOS.parentNode) {
      preNotice = document.createElement('div');
      preNotice.id = 'preOrderPaymentNoticeInStep3';
      preNotice.style.cssText = 'background:#f5f3ff; border:1.5px solid #c4b5fd; border-radius:10px; padding:10px 12px; margin-bottom:10px; font-size:12px; color:#5b21b6; line-height:1.45;';
      preNotice.innerHTML = '<i class="fa-solid fa-triangle-exclamation" style="color:#7c3aed; margin-right:4px;"></i> <strong>Đơn hàng chứa xe Pre-Order:</strong> Mẫu xe chưa có sẵn tại kho thực tế nên cửa hàng <strong>áp dụng Đặt Cọc 30% hoặc Chuyển khoản Full qua VietQR PayOS 24/7</strong> tự động duyệt ngay để giữ suất cho bạn!';
      optPayOS.parentNode.insertBefore(preNotice, optPayOS);
    } else if (preNotice) {
      preNotice.style.display = 'block';
    }
  } else {
    if (optPayOS) optPayOS.style.display = 'flex';
    if (optFull) optFull.style.display = 'none';
    if (preNotice) preNotice.style.display = 'none';

    // Tùy chọn Đặt cọc trước 30% cho hàng có sẵn (đồng bộ câu chữ Showroom vs SPX)
    const isPickupStep3 = checkoutShippingMode === 'SHOWROOM_PICKUP';
    if (optDeposit) {
      optDeposit.style.display = 'flex';
      const depTitle = optDeposit.querySelector('.opt-title');
      const depBadge = optDeposit.querySelector('.opt-header span');
      const depDesc = optDeposit.querySelector('.opt-desc');
      if (depTitle) {
        depTitle.innerHTML = isPickupStep3
          ? '<i class="fa-solid fa-money-bill-transfer" style="color:#dc2626; margin-right:4px;"></i> Đặt cọc trước 30% + trả phần còn lại tại Showroom (PayOS VietQR)'
          : '<i class="fa-solid fa-money-bill-transfer" style="color:#dc2626; margin-right:4px;"></i> Đặt cọc trước 30% + COD khi nhận xe (PayOS VietQR)';
      }
      if (depBadge) {
        depBadge.innerHTML = '<i class="fa-solid fa-bolt" style="margin-right:3px;"></i> Đặt Cọc Linh Hoạt (30%)';
        depBadge.style.background = '#ea580c';
      }
      if (depDesc) {
        depDesc.innerHTML = isPickupStep3
          ? 'Quét mã VietQR chuyển cọc 30% chốt đơn giữ xe tối đa 7 ngày. Phần tiền 70% còn lại thanh toán trực tiếp tại Showroom Biên Hòa khi đến nhận xe.'
          : 'Quét mã VietQR chuyển cọc 30% chốt đơn giữ xe. Số tiền còn lại sẽ thanh toán COD cho Shipper SPX khi nhận xe.';
      }
    }

    if (optCod) {
      optCod.style.display = 'flex';
      if (!isCodEligible) {
        // Chưa đủ điều kiện VIP Bạch Kim (> 1.000.000đ): Làm mờ và khóa tương tác
        optCod.classList.add('is-locked');
        optCod.style.opacity = '0.55';
        optCod.style.background = '#f8fafc';
        optCod.style.borderColor = '#cbd5e1';
        optCod.style.cursor = 'not-allowed';
        if (codRadio) {
          codRadio.disabled = true;
          if (codRadio.checked) codRadio.checked = false;
        }
        if (selectedCheckoutPaymentMethod === 'COD') {
          selectedCheckoutPaymentMethod = 'VIETQR_PAYOS';
          const payosRadio = document.querySelector('input[name="checkoutPaymentMethod"][value="VIETQR_PAYOS"]');
          if (payosRadio) payosRadio.checked = true;
        }
        if (codBadge) {
          codBadge.innerHTML = '<i class="fa-solid fa-lock" style="color:#dc2626;"></i> Khóa: Cần VIP Bạch Kim (trên 1.000.000đ)';
          codBadge.style.background = '#fef2f2';
          codBadge.style.color = '#dc2626';
          codBadge.style.borderColor = '#fecaca';
        }
        if (codDesc) {
          codDesc.innerHTML = `            <i class="fa-solid fa-lock" style="margin-right:4px;"></i> Phương thức bị khóa để phòng chống bom đơn. Chỉ mở cho thành viên từ VIP Bạch Kim trở lên (đã mua &amp; nhận hàng thành công trên 1.000.000đ). Di chuột vào để xem chi tiết.`;
        }
        if (codProgressText) {
          codProgressText.innerHTML = `Cấp bậc hiện tại: <strong>${vip.label} (${vip.rangeLabel || vip.tierName})</strong><br>Tích lũy nhận hàng: <strong>${formatVND(deliveredSpent)} / 1.000.000đ</strong><br><span style="color:#f59e0b;">(Cần thêm ${formatVND(Math.max(0, 1000001 - deliveredSpent))} để mở khóa Ship COD)</span>`;
        }
        optCod.onclick = (e) => {
          e.preventDefault();
          e.stopPropagation();
          showToast(`Phương thức Ship COD 100% đang bị khóa để chống bom đơn! Chỉ mở cho thành viên từ VIP Bạch Kim trở lên (đã mua & nhận hàng trên 1.000.000đ). Hiện tại: ${vip.label} (${formatVND(deliveredSpent)} / 1.000.000đ). Bạn có thể chọn Đặt cọc 30% hoặc Thanh toán PayOS VietQR!`, 'warning', 5000);
          return false;
        };
      } else {
        // Đã đủ điều kiện >= 1.000.001đ (VIP Bạch Kim, VIP Kim Cương)
        optCod.classList.remove('is-locked');
        optCod.style.opacity = '1';
        optCod.style.cursor = 'pointer';
        optCod.onclick = null;
        if (codRadio) codRadio.disabled = false;
        if (codBadge) {
          codBadge.innerHTML = '<i class="fa-solid fa-circle-check" style="color:#059669;"></i> Đã mở khóa COD';
          codBadge.style.background = '#ecfdf5';
          codBadge.style.color = '#059669';
          codBadge.style.borderColor = '#a7f3d0';
        }
        if (codDesc) {
          codDesc.innerHTML = isPickupStep3
            ? `Thanh toán toàn bộ tiền hàng trực tiếp tại Showroom Biên Hòa khi đến nhận và kiểm tra kiện xe nguyên seal (Đặc quyền VIP Bạch Kim+).`
            : `Thanh toán toàn bộ tiền hàng cho shipper SPX Express khi nhận và đồng kiểm kiện xe nguyên seal (Đặc quyền VIP Bạch Kim+).`;
        }
        if (codProgressText) {
          codProgressText.innerHTML = isPickupStep3
            ? `Tài khoản đạt chuẩn ${vip.label}. Đã mở khóa quyền lợi giữ xe & thanh toán trực tiếp 100% tại Showroom!`
            : `Tài khoản đạt chuẩn ${vip.label}. Đã mở khóa quyền lợi nhận hàng COD 100%!`;
        }
      }
    }
  }

  const totals = calculateCheckoutTotals();
  const { subtotal, shippingFee, shippingLabel, protectorFee, voucherDiscount, productPayable, grandTotal, depositAmount } = totals;
  const isPickup = checkoutShippingMode === 'SHOWROOM_PICKUP';

  let payNowAmount = 0;
  let remainingProductCod = 0;
  let payableOnDelivery = grandTotal;
  let labelPayNow = '';
  let noteText = '';

  if (selectedCheckoutPaymentMethod === 'COD') {
    payNowAmount = 0;
    remainingProductCod = productPayable;
    payableOnDelivery = productPayable + shippingFee;
    labelPayNow = 'Chuyển khoản trước cho Shop:';
    noteText = isPickup
      ? `<i class="fa-solid fa-store" style="color:#059669;"></i> Bạn đến nhận xe trực tiếp tại Showroom Biên Hòa và thanh toán <strong>${formatVND(payableOnDelivery)}</strong> tại quầy (phí vận chuyển <strong>0đ</strong>, giữ xe tối đa 7 ngày).`
      : `<i class="fa-solid fa-hand-holding-dollar" style="color:#059669;"></i> Khi nhận xe, bạn thanh toán <strong>${formatVND(payableOnDelivery)}</strong> cho bưu tá SPX (gồm <strong>${formatVND(productPayable)}</strong> tiền hàng của Shop + <strong>${formatVND(shippingFee)}</strong> phí ship của SPX Express).`;
  } else if (selectedCheckoutPaymentMethod === 'VIETQR_PAYOS') {
    payNowAmount = hasPreOrder ? depositAmount : productPayable;
    remainingProductCod = Math.max(0, productPayable - payNowAmount);
    payableOnDelivery = remainingProductCod + shippingFee;
    labelPayNow = hasPreOrder ? 'Cọc 30% tiền hàng qua PayOS VietQR:' : 'Chuyển khoản 100% tiền hàng cho Shop:';
    noteText = hasPreOrder
      ? (isPickup
          ? `<i class="fa-solid fa-store" style="color:#0284c7;"></i> Cọc 30% tiền hàng qua PayOS = <strong>${formatVND(payNowAmount)}</strong>. Phần còn lại <strong>${formatVND(remainingProductCod)}</strong> thanh toán trực tiếp tại Showroom Biên Hòa khi đến lấy xe (0đ phí ship).`
          : `<i class="fa-solid fa-bolt" style="color:#0284c7;"></i> Cọc 30% chỉ tính trên tiền hàng của Shop = <strong>${formatVND(payNowAmount)}</strong> (không tính phí ship SPX). Khi nhận xe thanh toán cho bưu tá SPX: <strong>${formatVND(payableOnDelivery)}</strong> (Hàng còn lại ${formatVND(remainingProductCod)} + Ship SPX ${formatVND(shippingFee)}).`)
      : `<i class="fa-solid fa-bolt" style="color:#0284c7;"></i> Bạn chỉ chuyển <strong>${formatVND(productPayable)}</strong> (100% tiền hàng) cho Shop qua PayOS VietQR. ${isPickup ? 'Nhận trực tiếp tại Showroom Biên Hòa (phí vận chuyển <strong>0đ</strong> — đến lấy xe không cần trả thêm!).' : (shippingFee > 0 ? `Phí vận chuyển <strong>${formatVND(shippingFee)}</strong> là của đơn vị SPX Express — bạn trả riêng cho bưu tá SPX khi nhận xe!` : 'Nhận trực tiếp tại Showroom Biên Hòa nên phí vận chuyển là <strong>0đ</strong>!')}`;
  } else if (selectedCheckoutPaymentMethod === 'BANK_TRANSFER' || selectedCheckoutPaymentMethod === 'FULL_TRANSFER') {
    payNowAmount = productPayable;
    remainingProductCod = 0;
    payableOnDelivery = shippingFee;
    labelPayNow = 'Chuyển khoản 100% tiền hàng qua MB Bank:';
    noteText = `<i class="fa-solid fa-credit-card" style="color:#2563eb;"></i> Bạn chuyển đúng <strong>${formatVND(productPayable)}</strong> tiền hàng cho Shop. ${!isPickup && shippingFee > 0 ? `Khi nhận kiện xe bạn chỉ trả <strong>${formatVND(shippingFee)}</strong> phí ship trực tiếp cho bưu tá SPX Express.` : 'Khi đến nhận xe bạn không phải trả thêm khoản nào (0đ).'}`;
  } else {
    payNowAmount = depositAmount > 0 ? depositAmount : Math.round(productPayable * 0.3);
    remainingProductCod = Math.max(0, productPayable - payNowAmount);
    payableOnDelivery = remainingProductCod + shippingFee;
    labelPayNow = 'Cọc 30% tiền hàng qua VietQR cho Shop:';
    noteText = isPickup
      ? `<i class="fa-solid fa-store" style="color:#dc2626;"></i> Cọc 30% tiền hàng giữ xe tại Showroom (<strong>30% × ${formatVND(productPayable)} = ${formatVND(payNowAmount)}</strong>, giữ xe tối đa 7 ngày). Khi đến nhận xe tại Showroom Biên Hòa, bạn thanh toán phần còn lại <strong>${formatVND(remainingProductCod)}</strong> (phí ship <strong>0đ</strong>).`
      : `<i class="fa-solid fa-money-bill-transfer" style="color:#dc2626;"></i> Cọc 30% chỉ tính trên tiền hàng (<strong>30% × ${formatVND(productPayable)} = ${formatVND(payNowAmount)}</strong>, không cộng phí ship SPX). Khi nhận xe bạn trả cho bưu tá SPX: <strong>${formatVND(payableOnDelivery)}</strong> (gồm <strong>${formatVND(remainingProductCod)}</strong> tiền hàng còn lại + <strong>${formatVND(shippingFee)}</strong> phí ship SPX).`;
  }

  const itemsPreviewHtml = `
    <div style="background:#f8fafc; border:1px solid #e2e8f0; border-radius:10px; padding:12px; margin-bottom:12px; text-align:left;">
      <div style="font-size:11.5px; font-weight:800; color:#475569; text-transform:uppercase; margin-bottom:8px; display:flex; justify-content:space-between; align-items:center;">
        <span><i class="fa-solid fa-cubes-stacked" style="color:var(--color-primary); margin-right:4px;"></i> Mô hình đã chọn (${selectedItems.length} mẫu):</span>
        <button type="button" onclick="goToCheckoutStep(1)" style="border:none; background:none; color:#2563eb; font-size:11.5px; font-weight:700; cursor:pointer;">
          <i class="fa-solid fa-pen-to-square"></i> Đổi Box/Card
        </button>
      </div>
      <div style="display:flex; flex-direction:column; gap:6px;">
        ${selectedItems.map(it => {
          const pack = it.packType || 'box';
          return `
            <div style="display:flex; align-items:center; justify-content:space-between; gap:10px; font-size:12px; border-bottom:1px dashed #e2e8f0; padding-bottom:5px;">
              <div style="display:flex; align-items:center; gap:8px; overflow:hidden;">
                <img src="${escapeHtml(resolveStorefrontImageUrl(it.imageUrl || 'image/hero-banner.jpg'))}" style="width:36px; height:36px; object-fit:contain; border-radius:6px; border:1.5px solid #e2e8f0; background:#fff; padding:1px; flex-shrink:0;" onerror="this.onerror=null; this.src='image/hero-banner.jpg';">
                <div style="overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">
                  <div style="font-weight:700; color:#0f172a; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; max-width:280px;">${escapeHtml(it.name)}</div>
                  <div style="display:flex; align-items:center; gap:6px; margin-top:1px;">
                    <span class="pack-badge ${pack === 'card' ? 'pack-card' : 'pack-box'}">${pack === 'card' ? '<i class="fa-solid fa-shield-halved"></i> VỈ CARD' : '<i class="fa-solid fa-box"></i> HỘP BOX'}</span>
                    <span style="color:#64748b; font-size:11px;">x${it.quantity}</span>
                  </div>
                </div>
              </div>
              <div style="text-align:right; flex-shrink:0;">
                <strong style="color:var(--color-primary); font-size:12.5px;">${formatVND(it.price * it.quantity)}</strong>
              </div>
            </div>
          `;
        }).join('')}
      </div>
    </div>
  `;

  summaryEl.innerHTML = `
    ${itemsPreviewHtml}
    <div style="background:#f8fafc; border-radius:10px; padding:12px 14px; border:1px solid #e2e8f0; font-size:12.5px;">
      <div style="display:flex; justify-content:space-between; margin-bottom:5px;">
        <span style="color:#64748b;">Tạm tính mô hình (${selectedItems.length} mẫu):</span>
        <strong>${formatVND(subtotal)}</strong>
      </div>
      ${protectorFee > 0 ? `
        <div style="display:flex; justify-content:space-between; margin-bottom:5px;">
          <span style="color:#64748b;"><i class="fa-solid fa-shield-cat" style="color:#2563eb; margin-right:4px;"></i> Hộp nhựa PVC Protector chống cấn góc:</span>
          <strong style="color:#2563eb;">+${formatVND(protectorFee)}</strong>
        </div>
      ` : ''}
      ${voucherDiscount > 0 ? `
        <div style="display:flex; justify-content:space-between; margin-bottom:5px; color:#059669;">
          <span><i class="fa-solid fa-ticket" style="margin-right:4px;"></i> Ưu đãi Voucher (${escapeHtml(checkoutAppliedVoucher?.code || '')}):</span>
          <strong>-${formatVND(voucherDiscount)}</strong>
        </div>
      ` : ''}
      <div style="display:flex; justify-content:space-between; margin-bottom:5px; font-weight:700; color:#0f172a;">
        <span>Tiền hàng thanh toán cho Shop:</span>
        <span>${formatVND(productPayable)}</span>
      </div>
      <div style="display:flex; justify-content:space-between; margin-bottom:6px;">
        <span style="color:#64748b;"><i class="fa-solid ${isPickup ? 'fa-store' : 'fa-truck-fast'}" style="color:#ea580c; margin-right:4px;"></i> ${escapeHtml(shippingLabel)}:</span>
        <strong style="color:#0369a1;">${shippingFee === 0 ? '0đ (Miễn phí)' : formatVND(shippingFee)}</strong>
      </div>
      <div style="display:flex; justify-content:space-between; margin-bottom:6px; font-weight:800; padding-top:6px; border-top:1px dashed #cbd5e1;">
        <span style="color:var(--color-navy);">${isPickup ? 'Tổng giá trị đơn (Nhận tại Showroom):' : 'Tổng giá trị đơn (Hàng + Ship SPX):'}</span>
        <span style="color:var(--color-navy); font-size:14px;">${formatVND(grandTotal)}</span>
      </div>
      <div style="border-top:1.5px solid #e2e8f0; margin-top:8px; padding-top:8px; display:flex; flex-direction:column; gap:5px;">
        <div style="display:flex; justify-content:space-between; align-items:center;">
          <span style="font-size:12.5px; font-weight:800; color:${payNowAmount > 0 ? '#dc2626' : '#475569'};">
            ${labelPayNow}
          </span>
          <span style="font-size:16px; font-weight:900; color:${payNowAmount > 0 ? '#dc2626' : '#475569'};">
            ${formatVND(payNowAmount)}
          </span>
        </div>
        <div style="display:flex; justify-content:space-between; align-items:center; background:#fff7ed; border:1px solid #fed7aa; padding:6px 10px; border-radius:7px;">
          <span style="font-size:12px; font-weight:800; color:#c2410c;">
            ${isPickup ? 'Thanh toán trực tiếp tại Showroom khi nhận xe:' : 'Thanh toán cho bưu tá SPX khi nhận xe:'}
          </span>
          <span style="font-size:14px; font-weight:900; color:#c2410c;">
            ${formatVND(payableOnDelivery)}${!isPickup && shippingFee > 0 ? ` <em style="font-size:11px; font-weight:600; font-style:normal;">(${remainingProductCod > 0 ? `Hàng ${formatVND(remainingProductCod)} + ` : ''}Ship SPX ${formatVND(shippingFee)})</em>` : (isPickup && payableOnDelivery === 0 ? ' <em style="font-size:11px; font-weight:600; font-style:normal;">(Đã thanh toán đủ)</em>' : '')}
          </span>
        </div>
      </div>
      <div style="font-size:11.5px; color:#475569; margin-top:8px; line-height:1.45; background:#ffffff; padding:8px 10px; border-radius:6px; border:1px solid #e2e8f0;">
        ${noteText}
      </div>
    </div>
  `;
}

let activeStep4OrderCode = null;

async function handleCheckoutSubmit(e) {
  if (e && e.preventDefault) e.preventDefault();

  const check = validateCheckoutStep2Fields();
  if (!check.valid) {
    goToCheckoutStep(2);
    return;
  }
  const name = check.name;
  const phone = check.phone;
  const email = check.email;
  const addrVal = check.addrVal;
  const address = addrVal.address;
  const rawNote = document.getElementById('checkoutNote')?.value.trim() || '';

  const btn = document.getElementById('btnSubmitOrder');
  const btnText = document.getElementById('submitOrderBtnText');
  if (btn) btn.disabled = true;
  if (btnText) btnText.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Đang gửi đơn sang hệ thống Admin...';

  const normalizedPayMethod = selectedCheckoutPaymentMethod === 'FULL_TRANSFER'
    ? 'BANK_TRANSFER'
    : (selectedCheckoutPaymentMethod || 'DEPOSIT');

  if (normalizedPayMethod === 'COD' && !isCustomerCodEligible()) {
    const deliveredSpent = getCustomerDeliveredSpent();
    const vip = getCustomerVipInfo(deliveredSpent);
    showToast(`Phương thức Ship COD 100% đang bị khóa để chống bom đơn! Chỉ áp dụng cho tài khoản từ VIP Bạch Kim trở lên (đã mua & nhận hàng trên 1.000.000đ). Cấp hiện tại của bạn: ${vip.label} (${formatVND(deliveredSpent)} / 1.000.000đ). Vui lòng chọn Đặt cọc 30% hoặc Chuyển khoản VietQR MB Bank!`, 'error', 5500);
    if (btn) btn.disabled = false;
    if (btnText) btnText.innerHTML = 'Xác Nhận Đặt Cọc & Hoàn Tất Đơn Hàng <i class="fa-solid fa-arrow-right" style="margin-left:6px;"></i>';
    selectedCheckoutPaymentMethod = 'DEPOSIT';
    const depRadio = document.querySelector('input[name="checkoutPaymentMethod"][value="DEPOSIT"]');
    if (depRadio) depRadio.checked = true;
    goToCheckoutStep(3);
    return;
  }

  const totals = calculateCheckoutTotals();
  let pickupDateVal = '';
  if (checkoutShippingMode === 'SHOWROOM_PICKUP') {
    const pdEl = document.getElementById('checkoutPickupDate');
    pickupDateVal = String(pdEl?.value || '').trim();
    const now = new Date();
    const toIso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const minStr = toIso(now);
    const maxStr = toIso(new Date(now.getFullYear(), now.getMonth(), now.getDate() + 7));
    if (!pickupDateVal || pickupDateVal < minStr || pickupDateVal > maxStr) {
      showToast('Vui lòng chọn ngày hẹn đến nhận xe tại Showroom trong vòng 7 ngày kể từ hôm nay!', 'warning', 4500);
      if (btn) btn.disabled = false;
      if (btnText) btnText.innerHTML = 'Xác Nhận Đặt Cọc & Hoàn Tất Đơn Hàng <i class="fa-solid fa-arrow-right" style="margin-left:6px;"></i>';
      goToCheckoutStep(3);
      pdEl?.focus();
      return;
    }
  }
  const addonTags = [];
  if (checkoutShippingMode === 'SHOWROOM_PICKUP') {
    const pParts = pickupDateVal.split('-');
    const pFmt = pParts.length === 3 ? `${pParts[2]}/${pParts[1]}/${pParts[0]}` : pickupDateVal;
    addonTags.push(`[NHẬN TẠI SHOWROOM BIÊN HÒA • HẸN ${pFmt} • GIỮ TỐI ĐA 7 NGÀY]`);
  }
  if (checkoutBoxProtector) addonTags.push('[+HỘP NHỰA PROTECTOR PVC 15K]');
  if (checkoutAppliedVoucher) addonTags.push(`[VOUCHER: ${checkoutAppliedVoucher.code} -${formatVND(totals.voucherDiscount)}]`);

  const finalNote = [addonTags.join(' '), rawNote].filter(Boolean).join(' | ');

  const shippingMethod = checkoutShippingMode === 'SHOWROOM_PICKUP' ? 'PICKUP' : 'SPX';

  const selectedCheckoutItems = cart.filter(it => it.selected !== false);
  if (!selectedCheckoutItems.length) {
    showToast('Chưa có mô hình xe nào được chọn để đặt cọc!', 'warning');
    if (btn) btn.disabled = false;
    return;
  }

  // Kiểm tra tồn kho độc lập Box / Card từng món trước khi gửi đơn hàng
  for (const it of selectedCheckoutItems) {
    const prod = (allProducts && allProducts.length ? allProducts : FALLBACK_PRODUCTS).find(p => (p.ProductId || p.id) == it.productId);
    if (!prod) continue;
    const isPre = String(prod.Status || prod.status || '').toLowerCase() === 'pre_order';
    if (!isPre) {
      const pricing = getProductBoxCardPricing(prod);
      const pack = it.packType || 'box';
      const available = pack === 'card' ? Number(pricing.stockCard ?? 0) : Number(pricing.stockBox ?? 0);
      const packLabel = pack === 'card' ? 'Bản Vỉ Card' : 'Bản Hộp Box';
      if (available <= 0) {
        showToast(`Rất tiếc! Mẫu xe "${it.name}" (${packLabel}) hiện đã hết hàng trong kho! Vui lòng chọn bản còn hàng hoặc xóa khỏi giỏ để tiếp tục!`, 'error', 6000);
        if (btn) btn.disabled = false;
        if (btnText) btnText.innerHTML = 'Xác Nhận Đặt Cọc & Hoàn Tất Đơn Hàng <i class="fa-solid fa-arrow-right" style="margin-left:6px;"></i>';
        goToCheckoutStep(1);
        renderCartDrawer();
        return;
      }
      if (it.quantity > available) {
        showToast(`Rất tiếc! Mẫu xe "${it.name}" (${packLabel}) chỉ còn ${available} xe trong kho (bạn đặt ${it.quantity}). Vui lòng giảm số lượng!`, 'error', 6000);
        if (btn) btn.disabled = false;
        if (btnText) btnText.innerHTML = 'Xác Nhận Đặt Cọc & Hoàn Tất Đơn Hàng <i class="fa-solid fa-arrow-right" style="margin-left:6px;"></i>';
        goToCheckoutStep(1);
        renderCartDrawer();
        return;
      }
    }
  }

  const payload = {
    fullName: name,
    phone: phone,
    email: email || (currentUser ? currentUser.email : ''),
    address: address,
    pickupDate: pickupDateVal || null,
    pickup_date: pickupDateVal || null,
    address_type: addrVal.address_type || 'new',
    addressType: addrVal.address_type || 'new',
    province_code: addrVal.province_code || null,
    province_name: addrVal.province_name || null,
    district_code: addrVal.address_type === 'old' ? (addrVal.district_code || null) : null,
    district_name: addrVal.address_type === 'old' ? (addrVal.district_name || null) : null,
    ward_code: addrVal.ward_code || null,
    ward_name: addrVal.ward_name || null,
    street_detail: addrVal.street_detail || null,
    note: finalNote,
    paymentMethod: normalizedPayMethod,
    shippingMethod: shippingMethod,
    shippingFee: totals.shippingFee,
    boxProtector: checkoutBoxProtector ? 1 : 0,
    protectorFee: totals.protectorFee || 0,
    voucherCode: checkoutAppliedVoucher ? checkoutAppliedVoucher.code : null,
    voucherDiscount: totals.voucherDiscount || 0,
    totalAmount: totals.grandTotal,
    depositAmount: totals.depositAmount,
    items: selectedCheckoutItems.map(i => {
      const chosenPack = i.packType || 'box';
      return {
        productId: i.productId,
        sku: i.sku,
        name: i.name,
        price: i.price,
        packType: chosenPack,
        packagingOption: chosenPack,
        deposit: i.depositAmount || Math.round(i.price * 0.3),
        image: i.imageUrl,
        orderType: i.isPreOrder ? 'PRE_ORDER' : 'IN_STOCK',
        quantity: i.quantity
      };
    })
  };

  try {
    try {
      localStorage.setItem('minigt_customer_phone', phone);
      localStorage.setItem('minigt_customer_name', name);
    } catch (_) {}

    const json = await api.post('/api/orders', payload);
    const createdOrder = json.order || json.data;

    if (json.success && createdOrder) {
      const code = createdOrder.code || createdOrder.orderCode || createdOrder.OrderCode;
      if (api && api.addMyOrderCode) api.addMyOrderCode(code);
      if (typeof rememberCustomerOrderCode === 'function') rememberCustomerOrderCode(code);
      if (typeof upsertSharedOrder === 'function') upsertSharedOrder(createdOrder);
      if (typeof launchCollectorConfetti === 'function') launchCollectorConfetti();

      // Cập nhật thông tin nhận hàng cho tài khoản hội viên (chỉ cập nhật thông tin cá nhân, KHÔNG cộng VIP trước khi nhận hàng)
      if (currentUser) {
        currentUser.totalOrders = (currentUser.totalOrders || 0) + 1;

        // Tự động đồng bộ số điện thoại và địa chỉ nhận hàng vào hồ sơ hội viên Supabase
        let profileChanged = false;
        if (phone && (!currentUser.phone || currentUser.phone !== phone)) {
          currentUser.phone = phone;
          profileChanged = true;
        }
        if (address && (!currentUser.address || currentUser.address !== address)) {
          currentUser.address = address;
          profileChanged = true;
        }
        if (name && (!currentUser.fullName || currentUser.fullName !== name)) {
          currentUser.fullName = name;
          profileChanged = true;
        }

        try { localStorage.setItem('minigt_user', JSON.stringify(currentUser)); } catch (_) {}

        if (profileChanged) {
          try {
            safeFetch('/api/auth/profile', {
              method: 'PUT',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                userId: currentUser.userId || currentUser.id,
                email: currentUser.email,
                fullName: currentUser.fullName,
                phone: currentUser.phone,
                address: currentUser.address,
                address_type: addrVal.address_type || 'new',
                addressType: addrVal.address_type || 'new',
                province_code: addrVal.province_code || null,
                province_name: addrVal.province_name || null,
                district_code: addrVal.address_type === 'old' ? (addrVal.district_code || null) : null,
                district_name: addrVal.address_type === 'old' ? (addrVal.district_name || null) : null,
                ward_code: addrVal.ward_code || null,
                ward_name: addrVal.ward_name || null,
                street_detail: addrVal.street_detail || null
              })
            }).catch(() => {});
          } catch (_) {}
        }
        if (api && api.getSharedUsers && api.saveSharedUsers) {
          try {
            const uList = api.getSharedUsers();
            const matchU = uList.find(u => u.email === currentUser.email || u.userId == currentUser.userId);
            if (matchU) {
              matchU.totalOrders = currentUser.totalOrders;
              api.saveSharedUsers(uList);
            }
          } catch (_) {}
        }
        updateUserHeaderUI();
      }

      showToast(`Đặt đơn #${code} thành công! Cảm ơn bạn đã đặt hàng, thông tin xác nhận kiện mô hình đã được gửi tự động qua email của bạn!`, 'success', 6000);
      renderCheckoutStep4(createdOrder);
      // Đồng bộ lại ngay số lượng Đã bán thật & tồn kho trên toàn bộ sản phẩm
      if (typeof loadProducts === 'function') {
        loadProducts().catch(() => {});
      }
    } else {
      showToast(json.message || 'Không thể khởi tạo đơn hàng, vui lòng kiểm tra lại.', 'error');
    }
  } catch (err) {
    showToast('Lỗi tạo đơn hàng: ' + (err.message || 'Vui lòng kiểm tra lại thông tin'), 'error');
  } finally {
    if (btn) btn.disabled = false;
    if (btnText) btnText.innerHTML = 'Xác Nhận & Đặt Hàng Ngay ➔';
  }
}

function confirmCustomerTransferDone(orderCode) {
  const btn = document.getElementById('btnConfirmTransferDone');
  if (btn) {
    btn.disabled = true;
    btn.innerHTML = '<i class="fa-solid fa-circle-check"></i> Đã báo Admin kiểm tra chuyển khoản!';
    btn.style.background = '#059669';
    btn.style.borderColor = '#059669';
  }
  const box = document.getElementById('paymentLiveStatusBox');
  if (box) {
    box.style.background = '#eff6ff';
    box.style.borderColor = '#60a5fa';
    box.innerHTML = `
      <div class="pulse-spinner" style="border-color:#2563eb; border-top-color:transparent;"></div>
      <div style="text-align:left;">
        <div style="font-weight:800; color:#1d4ed8; font-size:13px;">
          ✅ Đã gửi thông báo xác nhận chuyển khoản đơn #${escapeHtml(orderCode)} tới Admin!
        </div>
        <div style="font-size:11.5px; color:#334155; margin-top:2px;">
          Admin đang mở App MB Bank đối soát biến động số dư. Ngay khi Admin duyệt tiền, trạng thái sẽ nhảy trực tiếp tại đây!
        </div>
      </div>
    `;
  }
  safeFetch('/api/orders/notify-transfer', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ orderCode })
  }).catch(() => {});
  if (api && typeof api.emitRealtimeSync === 'function') {
    api.emitRealtimeSync('CUSTOMER_REPORTED_TRANSFER', { orderCode, timestamp: Date.now() });
  }
  showToast(`Đã gửi thông báo chuyển khoản đơn #${orderCode} tới Admin!`, 'success');
}

function renderCheckoutStep4(rawOrder) {
  const order = api.normalizeOrderObject ? api.normalizeOrderObject(rawOrder) : rawOrder;
  const orderCode = order.code || order.orderCode || order.OrderCode;
  activeStep4OrderCode = orderCode;

  // Chỉ xóa các mô hình xe đã được tích chọn và thanh toán trong đơn này, giữ lại xe chưa chọn
  cart = cart.filter(it => it.selected === false);
  saveCart(true);
  if (isCustomerAuthenticated()) {
    pushAccountStateToCloudNow({ merge: false });
  }
  renderCartDrawer();
  updateCartBadge();
  sessionStorage.removeItem('minigt_checkout_info');

  goToCheckoutStep(4);

  const container = document.getElementById('checkoutStep4Details');
  if (!container) return;

  const fin = computeCustomerOrderFinancials(order);
  const paymentMethod = (order.paymentMethod || selectedCheckoutPaymentMethod || 'DEPOSIT').toUpperCase();
  const isPickupStep4 = String(order.shippingMethod || order.ShippingMethod || '').toUpperCase().includes('PICKUP') || checkoutShippingMode === 'SHOWROOM_PICKUP';
  const isPayOS = paymentMethod.includes('PAYOS') || paymentMethod.includes('VIETQR_PAYOS') || paymentMethod === 'DEPOSIT';
  const isCOD = paymentMethod.includes('COD');
  const isFull = fin.isFullTransfer;

  const totalAmount = fin.total;
  const depositAmount = fin.depositAmount;
  const transferAmount = fin.qrTransferAmount;

  // Chủ động cập nhật bong bóng lời chào của Bé Bot ở góc trái để nhắc khách hỏi về đơn vừa đặt
  const aiGreetingEl = document.getElementById('aiLauncherGreeting');
  const aiPulseDot = document.getElementById('aiChatPulseDot');
  if (aiGreetingEl) {
    aiGreetingEl.innerHTML = `Cần hỗ trợ đơn <strong>#${escapeHtml(orderCode)}</strong>? Hỏi em ngay! 💬`;
  }
  if (aiPulseDot) aiPulseDot.style.display = 'block';

  const transferDesc = `MINI GT #${orderCode}`;
  const bankAcc = storeSettings?.bank_account_no || '87654321082007';
  const bankName = storeSettings?.bank_name || 'MBBank (Ngân Hàng Quân Đội)';
  const accName = storeSettings?.bank_account_name || 'DO QUOC THINH';
  const dynamicQrUrl = `https://img.vietqr.io/image/MB-${bankAcc}-compact2.png?amount=${Math.round(transferAmount)}&addInfo=${encodeURIComponent(transferDesc)}&accountName=${encodeURIComponent(accName)}`;
  const originalQrImg = 'image/qr-mb-doquocthinh.png';

  const orderItemsList = Array.isArray(order.items) && order.items.length > 0 ? order.items : [];
  const itemsPreviewStep4Html = orderItemsList.length > 0 ? `
    <div style="background:#ffffff; border:1.5px solid #e2e8f0; border-radius:12px; padding:12px 14px; margin-bottom:14px; text-align:left;">
      <div style="font-size:11.5px; font-weight:800; color:#475569; text-transform:uppercase; margin-bottom:8px;">
        <i class="fa-solid fa-cube" style="color:var(--color-primary); margin-right:4px;"></i> Danh sách mô hình xe đã đặt (${orderItemsList.length} mẫu):
      </div>
      <div style="display:flex; flex-direction:column; gap:6px;">
        ${orderItemsList.map(it => {
          const pack = String(it.packagingOption || it.packType || 'box').toLowerCase();
          const itPrice = Number(it.price || it.unitPrice || 0);
          const itQty = Number(it.quantity || 1);
          const pid = it.productId || it.ProductId || it.id;
          let pName = it.name || it.productName || it.ProductName || '';
          let pImg = it.image || it.imageUrl || it.ImageUrl || it.productImage || '';
          if ((!pName || !pImg || pImg.includes('hero-banner')) && pid) {
            const matched = (allProducts && allProducts.length ? allProducts : FALLBACK_PRODUCTS).find(p => (p.ProductId || p.id) == pid);
            if (matched) {
              if (!pName) pName = matched.Name || matched.name;
              if (!pImg || pImg.includes('hero-banner')) pImg = matched.ImageUrl || matched.image;
            }
          }
          if (!pName) pName = 'Mô hình MINI GT 1:64';
          if (!pImg) pImg = 'image/hero-banner.jpg';
          return `
            <div style="display:flex; align-items:center; justify-content:space-between; gap:10px; font-size:12px; border-bottom:1px dashed #f1f5f9; padding-bottom:5px;">
              <div style="display:flex; align-items:center; gap:8px; overflow:hidden;">
                <img src="${escapeHtml(resolveStorefrontImageUrl(pImg))}" onerror="this.onerror=null; this.src='image/hero-banner.jpg';" style="width:36px; height:36px; object-fit:contain; border-radius:6px; border:1px solid #e2e8f0; background:#f8fafc; padding:1px; flex-shrink:0;">
                <div style="overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">
                  <div style="font-weight:700; color:#0f172a; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; max-width:260px;" title="${escapeHtml(pName)}">${escapeHtml(pName)}</div>
                  <div style="display:flex; align-items:center; gap:6px; margin-top:1px;">
                    <span class="pack-badge ${pack === 'card' ? 'pack-card' : 'pack-box'}">${pack === 'card' ? '<i class="fa-solid fa-shield-halved"></i> VỈ CARD' : '<i class="fa-solid fa-box"></i> HỘP BOX'}</span>
                    <span style="color:#64748b; font-size:11px;">x${itQty}</span>
                  </div>
                </div>
              </div>
              <div style="text-align:right; flex-shrink:0;">
                <strong style="color:var(--color-primary); font-size:12.5px;">${formatVND(itPrice * itQty)}</strong>
              </div>
            </div>
          `;
        }).join('')}
      </div>
    </div>
  ` : '';

  container.innerHTML = `
    <div style="text-align:center;">
      <!-- KHỐI TRẠNG THÁI ĐƠN HÀNG & MÃ SPX THỜI GIAN THỰC (NẰM GỌN TRONG MODAL, KHÔNG ĐÈ NÚT) -->
      <div id="step4RealtimeApprovalBanner" style="background:#f0fdf4; border:1.5px solid #86efac; border-radius:12px; padding:16px; margin-bottom:14px; text-align:left;">
        <div style="display:flex; align-items:center; justify-content:space-between; gap:10px; margin-bottom:8px; flex-wrap:wrap;">
          <div style="display:flex; align-items:center; gap:10px;">
            <i class="fa-solid fa-circle-check" style="font-size:26px; color:#16a34a;"></i>
            <div>
              <h3 style="margin:0; font-size:16px; color:#15803d; font-weight:800;">ĐẶT HÀNG THÀNH CÔNG! ĐÃ GỬI TỚI ADMIN</h3>
              <div style="font-size:12.5px; color:#166534;">Mã đơn hàng của bạn: <strong style="color:#b91c1c; font-size:15px; font-family:monospace;">#${escapeHtml(orderCode)}</strong></div>
            </div>
          </div>
          <button type="button" class="btn btn-sm btn-outline" style="font-size:11px; padding:4px 10px;" onclick="copyToClipboard('${escapeHtml(orderCode)}', 'Đã sao chép mã đơn hàng!')">
            <i class="fa-regular fa-copy"></i> Copy mã đơn
          </button>
        </div>

        <div id="paymentLiveStatusBox" class="payment-status-pulsing" style="margin-top:8px; background:#ffffff; border:1.5px dashed #86efac; border-radius:10px; padding:12px 14px;">
          <div class="pulse-spinner"></div>
          <div style="text-align:left;">
            <div style="font-weight:800; color:#d97706; font-size:13px;">
              ${isPickupStep4
                ? '⏳ Đang chờ xác nhận thanh toán &amp; giữ xe tại Showroom Biên Hòa (tối đa 7 ngày)...'
                : '⏳ Đang kết nối trực tiếp với Admin — Chờ Admin duyệt đơn &amp; dán mã vận đơn SPX Express...'}
            </div>
            <div style="font-size:11.5px; color:#475569; margin-top:2px;">
              ${isPickupStep4
                ? 'Ngay khi hoàn tất quét QR PayOS hoặc Admin duyệt, trạng thái giữ xe tại <strong>Showroom 38/2 Võ Thị Sáu, Biên Hòa</strong> sẽ cập nhật tự động tại đây!'
                : 'Ngay khi Admin bấm <strong>Duyệt đơn</strong> hoặc lưu <strong>Mã SPX Express</strong>, thông báo và mã vận đơn sẽ tự động xuất hiện ngay tại đây!'}
            </div>
          </div>
        </div>
      </div>

      ${itemsPreviewStep4Html}

      <!-- BẢNG TÁCH BẠCH MINH BẠCH TIỀN HÀNG SHOP & GIAO NHẬN -->
      <div style="background:#f8fafc; border:1.5px solid #e2e8f0; border-radius:12px; padding:12px 14px; margin-bottom:14px; text-align:left; font-size:12.5px;">
        <div style="font-size:11.5px; font-weight:800; color:#0f172a; text-transform:uppercase; margin-bottom:8px; display:flex; justify-content:space-between; align-items:center;">
          <span><i class="fa-solid fa-file-invoice-dollar" style="color:#dc2626; margin-right:4px;"></i> Bảng Kê Hóa Đơn &amp; Đối Soát Thanh Toán</span>
          <span style="font-size:10.5px; color:#0369a1; background:#e0f2fe; padding:2px 8px; border-radius:999px; font-weight:700;">${isPickupStep4 ? 'Nhận tại Showroom (0đ ship)' : 'Chuẩn chống nhầm lẫn SPX'}</span>
        </div>
        <div style="display:flex; justify-content:space-between; margin-bottom:4px; color:#334155;">
          <span>Tiền hàng thanh toán cho Shop${fin.protectorFee > 0 ? ` (gồm Protector +${formatVND(fin.protectorFee)})` : ''}${fin.discountAmount > 0 ? ` (đã trừ Voucher -${formatVND(fin.discountAmount)})` : ''}:</span>
          <strong>${formatVND(fin.productPayable)}</strong>
        </div>
        <div style="display:flex; justify-content:space-between; margin-bottom:6px; color:#0369a1;">
          <span>${isPickupStep4 ? 'Nhận trực tiếp tại Showroom Biên Hòa (Giữ tối đa 7 ngày):' : 'Phí vận chuyển (thuộc đơn vị SPX Express):'}</span>
          <strong>${isPickupStep4 || fin.shippingFee === 0 ? '0đ (Miễn phí)' : formatVND(fin.shippingFee)}</strong>
        </div>
        <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(210px, 1fr)); gap:8px; margin-top:8px; padding-top:8px; border-top:1px dashed #cbd5e1;">
          <div style="background:#ffffff; border:1px solid #bfdbfe; border-radius:8px; padding:8px 10px;">
            <div style="font-size:11px; color:#1e40af; font-weight:700;">💳 Chuyển khoản VietQR cho Shop:</div>
            <div style="font-size:15px; font-weight:900; color:#dc2626; margin-top:2px;">${formatVND(fin.qrTransferAmount)}</div>
            <div style="font-size:10.5px; color:#64748b;">${fin.isCOD ? (isPickupStep4 ? 'Trả trực tiếp tại Showroom (0đ QR)' : 'Đơn Ship COD (Không cần quét QR)') : (fin.isPartialDeposit ? `Đúng 30% tiền hàng (${formatVND(fin.productPayable)})` : '100% tiền hàng của Shop (không cộng ship)')}</div>
          </div>
          <div style="background:#fff7ed; border:1px solid #fed7aa; border-radius:8px; padding:8px 10px;">
            <div style="font-size:11px; color:#9a3412; font-weight:700;">${isPickupStep4 ? '🏪 Trả trực tiếp tại Showroom khi nhận xe:' : '🚚 Trả cho bưu tá SPX khi nhận xe:'}</div>
            <div style="font-size:15px; font-weight:900; color:#c2410c; margin-top:2px;">${formatVND(fin.payableOnDelivery)}</div>
            <div style="font-size:10.5px; color:#7c2d12;">${isPickupStep4 ? (fin.remainingProductAmount > 0 ? `Phần tiền hàng 70% còn lại (0đ ship)` : 'Không cần trả thêm khi đến lấy xe (0đ)') : (fin.remainingProductAmount > 0 ? `Hàng còn lại ${formatVND(fin.remainingProductAmount)} + Ship SPX ${formatVND(fin.shippingFee)}` : (fin.shippingFee > 0 ? `Chỉ trả phí ship ${formatVND(fin.shippingFee)} cho SPX` : 'Không cần trả thêm (0đ)'))}</div>
          </div>
        </div>
      </div>

      ${isCOD ? `
        <div style="background:#f8fafc; border:1.5px solid #cbd5e1; border-radius:10px; padding:12px 14px; margin-bottom:14px; text-align:left;">
          <div style="font-weight:700; color:#1e293b; font-size:13px; margin-bottom:4px;">
            <i class="fa-solid ${isPickupStep4 ? 'fa-store' : 'fa-hand-holding-dollar'}" style="color:#059669; margin-right:4px;"></i> ${isPickupStep4 ? 'Hình thức: Nhận trực tiếp &amp; thanh toán tại Showroom Biên Hòa' : 'Hình thức: Thanh toán khi nhận hàng (Ship COD SPX)'}
          </div>
          <div style="font-size:12px; color:#64748b;">
            ${isPickupStep4
              ? `Tổng tiền thanh toán trực tiếp tại Showroom khi kiểm tra và nhận xe: <strong style="color:#dc2626; font-size:14px;">${formatVND(fin.payableOnDelivery)}</strong> (phí ship 0đ, giữ xe tối đa 7 ngày).`
              : `Tổng tiền thanh toán cho bưu tá SPX khi nhận và kiểm tra kiện xe: <strong style="color:#dc2626; font-size:14px;">${formatVND(fin.payableOnDelivery)}</strong> (gồm ${formatVND(fin.productPayable)} tiền hàng + ${formatVND(fin.shippingFee)} phí ship SPX).`}
          </div>
        </div>
      ` : (isPayOS ? `
        <div class="payos-payment-card" style="background:#ffffff; border:2px solid #0284c7; border-radius:12px; padding:16px; margin-bottom:14px; text-align:left; box-shadow:0 6px 20px rgba(2,132,199,0.12);">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px; border-bottom:1px solid #e0f2fe; padding-bottom:10px; flex-wrap:wrap; gap:8px;">
            <div style="display:flex; align-items:center; gap:8px;">
              <span style="background:#0284c7; color:#fff; font-size:11px; font-weight:900; padding:3px 8px; border-radius:6px; letter-spacing:0.5px;">⚡ PAYOS VIETQR</span>
              <strong style="font-size:14px; color:#0f172a;">${depositAmount > 0 ? 'QUÉT MÃ THANH TOÁN TIỀN CỌC TỰ ĐỘNG' : 'QUÉT MÃ THANH TOÁN ĐƠN HÀNG TỰ ĐỘNG'}</strong>
            </div>
            <span style="font-size:11.5px; color:#0369a1; background:#f0f9ff; padding:3px 10px; border-radius:12px; border:1px solid #bae6fd; font-weight:700;">
              <i class="fa-solid fa-bolt"></i> Xác nhận tức thì 24/7
            </span>
          </div>

          <div id="payosPaymentArea_${escapeHtml(orderCode)}" style="min-height:160px; display:flex; flex-direction:column; align-items:center; justify-content:center;">
            <div class="pulse-spinner" style="border-color:#0284c7; border-top-color:transparent; margin-bottom:10px;"></div>
            <div style="font-size:13px; font-weight:700; color:#0369a1;">Đang khởi tạo cổng thanh toán tự động PayOS VietQR...</div>
          </div>
        </div>
      ` : `
        <div class="bank-payment-card" style="background:#ffffff; border:1.5px solid #fecaca; border-radius:12px; padding:14px; margin-bottom:14px; text-align:left; box-shadow:0 4px 12px rgba(220,38,38,0.06);">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px; border-bottom:1px solid #f1f5f9; padding-bottom:8px;">
            <span style="font-size:12px; font-weight:800; color:#dc2626; text-transform:uppercase;">
              <i class="fa-solid fa-building-columns"></i> ${isFull ? 'Thanh toán Full 100% qua MB Bank' : 'Chuyển khoản cọc MB Bank'} (Đỗ Quốc Thịnh)
            </span>
            <button type="button" class="btn btn-sm btn-outline" style="font-size:10.5px; padding:2px 8px;" onclick="const img=document.getElementById('step4QrImg'); if(img.dataset.mode==='dynamic'){img.src='${originalQrImg}'; img.dataset.mode='original'; this.textContent='Chuyển sang QR tự điền tiền';}else{img.src='${dynamicQrUrl}'; img.dataset.mode='dynamic'; this.textContent='Xem QR gốc MB';}">
              Xem QR gốc MB
            </button>
          </div>

          <div style="display:grid; grid-template-columns: minmax(180px, 210px) 1fr; gap:16px; align-items:center;">
            <div style="text-align:center;">
              <img src="${dynamicQrUrl}" data-mode="dynamic" id="step4QrImg" alt="QR MB Bank" style="width:100%; max-width:210px; border-radius:10px; border:1.5px solid #e2e8f0; box-shadow:0 4px 12px rgba(0,0,0,0.08); padding:4px; background:#fff; margin:0 auto; display:block;" onerror="this.src='${originalQrImg}'">
              <div style="font-size:11px; color:#64748b; margin-top:5px; font-weight:600;"><i class="fa-solid fa-qrcode"></i> Quét mã VietQR MB</div>
            </div>

            <div style="font-size:12px;">
              <div style="display:flex; justify-content:space-between; margin-bottom:4px;">
                <span style="color:#64748b;">Ngân hàng:</span>
                <strong style="color:#1d4ed8;">${escapeHtml(bankName)}</strong>
              </div>
              <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:4px;">
                <span style="color:#64748b;">Số tài khoản:</span>
                <div style="display:flex; align-items:center; gap:4px;">
                  <strong style="font-family:var(--font-mono); color:#dc2626; font-size:13px;">${escapeHtml(bankAcc)}</strong>
                  <button type="button" class="btn-copy-mini" onclick="copyToClipboard('${escapeHtml(bankAcc)}', 'Đã copy STK MB Bank!')"><i class="fa-regular fa-copy"></i></button>
                </div>
              </div>
              <div style="display:flex; justify-content:space-between; margin-bottom:4px;">
                <span style="color:#64748b;">Chủ tài khoản:</span>
                <strong>${escapeHtml(accName)}</strong>
              </div>
              <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:4px;">
                <span style="color:#64748b;">${isFull ? 'Số tiền Full:' : 'Số tiền cọc:'}</span>
                <div style="display:flex; align-items:center; gap:4px;">
                  <strong style="color:#dc2626; font-size:13.5px; font-weight:800;">${formatVND(transferAmount)}</strong>
                  <button type="button" class="btn-copy-mini" onclick="copyToClipboard('${transferAmount}', 'Đã copy Số tiền!')"><i class="fa-regular fa-copy"></i></button>
                </div>
              </div>
              <div style="background:#eff6ff; border:1px solid #bfdbfe; border-radius:6px; padding:6px 8px; margin-top:4px;">
                <div style="font-size:10px; color:#1e40af; font-weight:700;">NỘI DUNG CHUYỂN KHOẢN (MEMO):</div>
                <div style="display:flex; justify-content:space-between; align-items:center; margin-top:2px;">
                  <strong style="color:#1d4ed8; font-family:var(--font-mono); font-size:13px;">${escapeHtml(transferDesc)}</strong>
                  <button type="button" class="btn-copy-mini" style="background:#2563eb; color:#fff;" onclick="copyToClipboard('${escapeHtml(transferDesc)}', 'Đã copy Nội dung chuyển khoản!')"><i class="fa-regular fa-copy"></i> Copy</button>
                </div>
              </div>
            </div>
          </div>

          <div style="margin-top:12px; padding-top:10px; border-top:1px dashed #e2e8f0; display:flex; justify-content:space-between; align-items:center; gap:10px; flex-wrap:wrap;">
            <span style="font-size:11.5px; color:#64748b;"><i class="fa-solid fa-bolt" style="color:#eab308;"></i> Sau khi quét mã chuyển khoản xong, bấm nút bên cạnh để báo Admin ưu tiên duyệt ngay:</span>
            <button type="button" id="btnConfirmTransferDone" class="btn btn-sm btn-primary" style="background:#2563eb; border-color:#2563eb; font-weight:800;" onclick="confirmCustomerTransferDone('${escapeHtml(orderCode)}')">
              <i class="fa-solid fa-paper-plane"></i> Tôi đã chuyển khoản xong
            </button>
          </div>
        </div>
      `)}

      <!-- Khối Trợ Lý AI Hỗ Trợ Đơn Hàng Tức Thì -->
      <div style="background:linear-gradient(135deg, #f0fdf4 0%, #ecfdf5 100%); border:1.5px solid #86efac; border-radius:12px; padding:12px 14px; margin-bottom:14px; text-align:left;">
        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px;">
          <div style="display:flex; align-items:center; gap:10px;">
            <div style="width:36px; height:36px; border-radius:50%; background:#16a34a; color:#fff; display:flex; align-items:center; justify-content:center; font-size:16px; flex-shrink:0;">
              <i class="fa-solid fa-wand-magic-sparkles"></i>
            </div>
            <div>
              <div style="font-weight:800; color:#15803d; font-size:13px;">Bé Bot AI Săn Xe đang sẵn sàng hỗ trợ đơn #${escapeHtml(orderCode)}!</div>
              <div style="font-size:11.5px; color:#166534; line-height:1.4;">
                Dự kiến giao SPX Express: <strong>Miền Nam (1-2 ngày)</strong> • <strong>Miền Trung (2-3 ngày)</strong> • <strong>Miền Bắc (3-4 ngày)</strong>
              </div>
            </div>
          </div>
          <button type="button" class="btn btn-sm" style="background:#16a34a; color:#fff; border:none; padding:7px 14px; border-radius:8px; font-weight:800; font-size:12px; display:inline-flex; align-items:center; gap:5px; box-shadow:0 3px 8px rgba(22,163,74,0.25); cursor:pointer;" onclick="openAiChatForOrderSupport('${escapeHtml(orderCode)}')">
            <i class="fa-solid fa-comments"></i> Hỏi Bé Bot về đơn này
          </button>
        </div>
      </div>

      <div class="stepper-actions" style="display:flex; justify-content:center; gap:10px; flex-wrap:wrap;">
        <button type="button" class="btn btn-outline" onclick="printCustomerOrderInvoice('${escapeHtml(orderCode)}')">
          <i class="fa-solid fa-print" style="margin-right:4px;"></i> In Phiếu Đơn / Cọc
        </button>
        <button type="button" class="btn btn-outline" onclick="closeModal('checkoutModal'); openMyOrdersModal();">
          <i class="fa-solid fa-box-archive" style="margin-right:4px;"></i> Mở Trung Tâm Đơn Hàng
        </button>
        <button type="button" class="btn btn-primary" onclick="closeModal('checkoutModal');">
          Hoàn tất &amp; Tiếp tục xem xe ➔
        </button>
      </div>
    </div>
  `;

  updateLiveStep4OrderStatus(order);
  startPaymentPolling(orderCode);
  if (isPayOS) {
    initPayosStep4Checkout(orderCode, transferAmount);
  }
}

async function initPayosStep4Checkout(orderCode, expectedAmount) {
  const container = document.getElementById(`payosPaymentArea_${orderCode}`);
  if (!container) return;

  try {
    const json = await safeFetch(`/api/orders/${encodeURIComponent(orderCode)}/payos-link`, {
      method: 'POST'
    });

    if (json && json.success && json.data) {
      if (typeof setCachedPayosQr === 'function') setCachedPayosQr(orderCode, json.data);
      const { checkoutUrl, qrCode, amount, accountNumber, accountName, bin } = json.data;
      const transferAmount = Number(amount || expectedAmount || 0);
      const memoCode = String(orderCode || '').startsWith('MGT') ? String(orderCode) : `MGT ${orderCode}`;

      const qrImageSrc = (qrCode && (qrCode.startsWith('http') || qrCode.startsWith('data:image')))
        ? qrCode
        : `https://img.vietqr.io/image/${bin || '970422'}-${accountNumber || '87654321082007'}-compact2.png?amount=${Math.round(transferAmount)}&addInfo=${encodeURIComponent(memoCode)}&accountName=${encodeURIComponent(accountName || 'DO QUOC THINH')}`;

      container.innerHTML = `
        <div style="display:grid; grid-template-columns: minmax(210px, 240px) 1fr; gap:18px; align-items:center; width:100%;">
          <div style="text-align:center;">
            <img src="${qrImageSrc}" onerror="this.onerror=null; this.src='image/qr-mb-doquocthinh.png';" alt="VietQR PayOS" style="width:100%; max-width:240px; border-radius:12px; border:2px solid #0284c7; box-shadow:0 6px 18px rgba(2,132,199,0.2); padding:6px; background:#fff; margin:0 auto; display:block;">
            <div style="font-size:11.5px; color:#475569; margin-top:6px; font-weight:700;"><i class="fa-solid fa-qrcode" style="color:#0284c7;"></i> Quét bằng app ngân hàng</div>
          </div>

          <div style="font-size:12.5px;">
            <div style="display:flex; justify-content:space-between; margin-bottom:6px;">
              <span style="color:#64748b;">Số tiền cần thanh toán:</span>
              <strong style="color:#dc2626; font-size:16px; font-weight:900;">${formatVND(transferAmount)}</strong>
            </div>
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
              <span style="color:#64748b;">Nội dung chuyển khoản (Memo):</span>
              <div style="display:flex; align-items:center; gap:6px;">
                <strong style="color:#0284c7; font-family:var(--font-mono, monospace); font-size:14px; font-weight:900; background:#f0f9ff; padding:2px 8px; border-radius:6px; border:1px solid #bae6fd;">${escapeHtml(memoCode)}</strong>
                <button type="button" class="btn-copy-mini" style="background:#0284c7; color:#fff;" onclick="copyToClipboard('${escapeHtml(memoCode)}', 'Đã copy nội dung!')"><i class="fa-regular fa-copy"></i> Copy</button>
              </div>
            </div>
            <div style="display:flex; justify-content:space-between; margin-bottom:6px;">
              <span style="color:#64748b;">Chủ tài khoản:</span>
              <strong>${escapeHtml(accountName || 'DO QUOC THINH')}</strong>
            </div>
            <div style="display:flex; justify-content:space-between; margin-bottom:8px;">
              <span style="color:#64748b;">Số tài khoản PayOS:</span>
              <div style="display:flex; align-items:center; gap:6px;">
                <strong style="font-family:var(--font-mono, monospace); color:#0f172a; font-size:13.5px;">${escapeHtml(accountNumber || '87654321082007')}</strong>
                <button type="button" class="btn-copy-mini" onclick="copyToClipboard('${escapeHtml(accountNumber || '87654321082007')}', 'Đã copy STK!')"><i class="fa-regular fa-copy"></i></button>
              </div>
            </div>

            <div style="margin-top:12px; display:flex; gap:8px; flex-wrap:wrap;">
              <a href="${checkoutUrl}" target="_blank" class="btn btn-sm" style="background:#0284c7; color:#fff; border:none; padding:8px 15px; border-radius:8px; font-weight:800; font-size:12px; text-decoration:none; display:inline-flex; align-items:center; gap:6px; box-shadow:0 4px 12px rgba(2,132,199,0.3);">
                <i class="fa-solid fa-arrow-up-right-from-square"></i> Mở Cổng Thanh Toán PayOS ↗
              </a>
              <button type="button" class="btn btn-sm" style="background:#16a34a; color:#fff; border:none; padding:8px 15px; border-radius:8px; font-weight:800; font-size:12px; display:inline-flex; align-items:center; gap:6px; box-shadow:0 4px 12px rgba(22,163,74,0.3); cursor:pointer;" onclick="triggerInstantPayOSCheck('${escapeHtml(orderCode)}')">
                <i class="fa-solid fa-arrows-rotate"></i> Tôi đã chuyển tiền (Kiểm tra ngay)
              </button>
              <button type="button" class="btn btn-sm btn-outline" style="border-color:#0284c7; color:#0284c7; font-weight:700; font-size:12px; padding:7px 12px;" onclick="copyToClipboard('${checkoutUrl}', 'Đã copy link thanh toán PayOS!')">
                <i class="fa-regular fa-copy"></i> Copy Link PayOS
              </button>
            </div>
          </div>
        </div>

        <div style="margin-top:14px; width:100%; background:#eff6ff; border:1px dashed #93c5fd; border-radius:8px; padding:10px 12px; display:flex; align-items:center; gap:10px;">
          <div class="pulse-spinner" style="border-color:#2563eb; border-top-color:transparent; flex-shrink:0;"></div>
          <div style="font-size:12px; color:#1e40af; line-height:1.4;">
            <strong>Hệ thống đang chờ bạn chuyển khoản:</strong> Sau khi bạn thực hiện giao dịch trên App ngân hàng, PayOS Webhook sẽ tự động xác nhận đơn hàng của bạn trong <strong>1 - 3 giây</strong>!
          </div>
        </div>
      `;
    } else {
      container.innerHTML = `
        <div style="padding:12px; color:#b91c1c; font-size:12.5px; text-align:center;">
          <i class="fa-solid fa-triangle-exclamation"></i> Không thể tạo mã PayOS tự động. Vui lòng liên hệ Admin hoặc quét mã chuyển khoản MB Bank!
        </div>
      `;
    }
  } catch (err) {
    console.warn('[PayOS Init Error]:', err);
    container.innerHTML = `
      <div style="padding:12px; color:#b91c1c; font-size:12.5px; text-align:center;">
        <i class="fa-solid fa-triangle-exclamation"></i> Lỗi kết nối PayOS: ${escapeHtml(err.message || 'Không thể tạo link')}.
      </div>
    `;
  }
}

// Quản lý các sự kiện thông báo đơn hàng & thanh toán đã được xác nhận (Persistent Notification Storage theo tài khoản)
function getOrderNotificationStorageKey() {
  try {
    if (!currentUser) return 'minigt_notified_order_events_guest';
    const uid = Number(currentUser.userId || currentUser.id || 0);
    if (uid > 0) return `minigt_notified_order_events_user_${uid}`;
    const email = String(currentUser.email || 'user').trim().toLowerCase();
    return `minigt_notified_order_events_${email}`;
  } catch (_) {
    return 'minigt_notified_order_events';
  }
}

function getAcknowledgedOrderEvents() {
  try {
    const userRaw = localStorage.getItem(getOrderNotificationStorageKey());
    const globalRaw = localStorage.getItem('minigt_notified_order_events');
    const userArr = userRaw ? JSON.parse(userRaw) : [];
    const globalArr = globalRaw ? JSON.parse(globalRaw) : [];
    return new Set([
      ...(Array.isArray(globalArr) ? globalArr : []),
      ...(Array.isArray(userArr) ? userArr : [])
    ]);
  } catch (_) {
    return new Set();
  }
}

function markOrderEventAsAcknowledged(code, status, subKey = '') {
  if (!code || !status) return;
  try {
    const key = `${String(code).trim().toUpperCase()}_${String(status).trim().toUpperCase()}_${String(subKey).trim().toUpperCase()}`;
    const storageKeys = ['minigt_notified_order_events', getOrderNotificationStorageKey()];
    storageKeys.forEach(sk => {
      try {
        const raw = localStorage.getItem(sk);
        const set = new Set(raw ? JSON.parse(raw) : []);
        set.add(key);
        const arr = Array.from(set);
        if (arr.length > 500) arr.splice(0, arr.length - 500);
        localStorage.setItem(sk, JSON.stringify(arr));
      } catch (_) {}
    });
  } catch (_) {}
}

function hasOrderEventBeenAcknowledged(code, status, subKey = '') {
  if (!code || !status) return false;
  const set = getAcknowledgedOrderEvents();
  const key = `${String(code).trim().toUpperCase()}_${String(status).trim().toUpperCase()}_${String(subKey).trim().toUpperCase()}`;
  return set.has(key);
}

function acknowledgeExistingOrderStateSilently(o) {
  if (!o) return;
  const c = o.OrderCode || o.orderCode || o.code;
  if (!c) return;
  const st = String(o.Status || o.status || 'PENDING').toUpperCase();
  const tk = String(o.TrackingCode || o.trackingCode || '').trim();
  const isNotified = Boolean(o.PreOrderNotified || o.preOrderNotified || o.isStockArrived) || ['PREPARING', 'SHIPPING', 'DELIVERED'].includes(st);
  const isCustCancel = String(o.CancelReason || o.cancelReason || '').toLowerCase().includes('khách');

  customerOrderStateSnapshot[c] = {
    status: st,
    tracking: tk,
    isStockArrived: isNotified,
    cancelledByCustomer: isCustCancel,
    hydrated: true
  };

  // Đánh dấu trạng thái hiện có của đơn hàng cũ để không bao giờ phát lại thông báo cũ khi tải trang hoặc đăng nhập
  if (st && st !== 'PENDING') {
    markOrderEventAsAcknowledged(c, st, '');
    markOrderEventAsAcknowledged(c, `STATUS_${st}`, '');
    markOrderEventAsAcknowledged(c, st, `${tk}_`);
  }
  if (tk) {
    markOrderEventAsAcknowledged(c, 'TRACKING', tk);
    markOrderEventAsAcknowledged(c, st, `${tk}_`);
  }
  if (isNotified) {
    markOrderEventAsAcknowledged(c, 'PREORDER_ARRIVED', 'ARRIVED');
    markOrderEventAsAcknowledged(c, st, `${tk}_arrived`);
    markOrderEventAsAcknowledged(c, 'CONFIRMED', '_arrived');
    markOrderEventAsAcknowledged(c, 'PREPARING', '_arrived');
  }
  if (st === 'DELIVERED') {
    markOrderEventAsAcknowledged(c, 'DELIVERED', '');
    markOrderEventAsAcknowledged(c, 'DELIVERED', `${tk}_`);
    markOrderEventAsAcknowledged(c, 'DELIVERED', `${tk}_arrived`);
    markOrderEventAsAcknowledged(c, 'PREORDER_ARRIVED', 'ARRIVED');
  }
  if (st === 'CANCELLED') {
    markOrderEventAsAcknowledged(c, 'CANCELLED', '');
  }
}

function parseOrderCancelMeta(rawReason) {
  const fullReason = String(rawReason || '').trim() || 'Admin đã xử lý hủy đơn';
  const low = fullReason.toLowerCase();
  const isAutoTimeout = low.includes('5 phút') || low.includes('tự động') || low.includes('quá hạn');
  const isCustCancel = !isAutoTimeout && (low.includes('khách') || low.includes('chủ động') || low.includes('yêu cầu hủy'));
  const cleanReason = fullReason.replace(/^khách(\s+hàng)?(\s+hủy|\s+yêu\s+cầu)?\s*[:\-–]\s*/i, '').trim() || fullReason;
  return { fullReason, cleanReason, isCustCancel, isAutoTimeout };
}

function updateLiveStep4OrderStatus(rawOrd) {
  if (!rawOrd) return;
  const ord = api.normalizeOrderObject ? api.normalizeOrderObject(rawOrd) : rawOrd;
  const box = document.getElementById('paymentLiveStatusBox');
  if (!box) return;

  const code = ord.code || ord.orderCode || ord.OrderCode || '';

  // CHẶN TRIỆT ĐỂ: Tuyệt đối không cho phép đơn hàng khác (kể cả đơn cũ bị hủy) ghi đè lên Step 4 của đơn đang mở!
  if (!activeStep4OrderCode || (code && code !== activeStep4OrderCode)) {
    return;
  }

  // Cập nhật trạng thái box thanh toán PayOS nếu đơn đã thanh toán thành công
  const payosArea = document.getElementById(`payosPaymentArea_${code}`);
  if (payosArea && (ord.paymentStatus === 'PAID' || ord.paymentStatus === 'PARTIALLY_PAID' || ord.status === 'CONFIRMED')) {
    payosArea.innerHTML = `
      <div style="text-align:center; padding:16px; width:100%; background:#f0fdf4; border:1.5px solid #86efac; border-radius:10px;">
        <i class="fa-solid fa-circle-check" style="color:#16a34a; font-size:36px; margin-bottom:8px;"></i>
        <div style="font-size:15px; font-weight:900; color:#15803d; text-transform:uppercase;">
          🎉 ĐÃ XÁC NHẬN THANH TOÁN TỰ ĐỘNG THÀNH CÔNG!
        </div>
        <div style="font-size:12px; color:#166534; margin-top:4px;">
          Cổng PayOS đã khớp lệnh và tự động duyệt đơn hàng của bạn. Bạn không cần chuyển khoản thêm nữa!
        </div>
      </div>
    `;
  }

  const status = String(ord.status || ord.Status || 'PENDING').toUpperCase();
  const trackingCode = ord.trackingCode || ord.TrackingCode || null;
  const isApproved = ['CONFIRMED', 'PREPARING', 'SHIPPING', 'DELIVERED'].includes(status) || Boolean(trackingCode);

  // Kích hoạt pháo hoa và thông báo chúc mừng DUY NHẤT 1 LẦN cho mỗi đơn hàng (chống lặp thông báo vĩnh viễn)
  const paymentAcknowledgedKey = `STEP4_PAID_${ord.paymentStatus}_${status}`;
  if ((ord.paymentStatus === 'PAID' || ord.paymentStatus === 'PARTIALLY_PAID' || isApproved) && status !== 'CANCELLED') {
    if (!hasOrderEventBeenAcknowledged(code, paymentAcknowledgedKey)) {
      markOrderEventAsAcknowledged(code, paymentAcknowledgedKey);
      if (typeof launchCollectorConfetti === 'function') launchCollectorConfetti();
      showToast(`🎉 Đơn hàng #${code} đã được xác nhận thanh toán tự động thành công!`, 'success', 5000);
    }
  }

  if (status === 'CANCELLED') {
    const cancelMeta = parseOrderCancelMeta(ord.cancelReason || ord.CancelReason);
    const { isCustCancel, isAutoTimeout, cleanReason } = cancelMeta;
    const cancelTitle = isAutoTimeout
      ? `⏱️ ĐƠN HÀNG #${escapeHtml(code)} ĐÃ TỰ ĐỘNG HỦY DO QUÁ HẠN 5 PHÚT CHƯA THANH TOÁN`
      : (isCustCancel
          ? `⚠️ ĐƠN HÀNG #${escapeHtml(code)} ĐÃ ĐƯỢC BẠN HỦY THÀNH CÔNG`
          : `❌ ĐƠN HÀNG #${escapeHtml(code)} ĐÃ BỊ HỦY BỞI QUẢN TRỊ VIÊN`);
    const iconColor = isAutoTimeout ? '#dc2626' : (isCustCancel ? '#d97706' : '#dc2626');
    const titleColor = isAutoTimeout ? '#dc2626' : (isCustCancel ? '#b45309' : '#dc2626');
    const bgReason = isCustCancel ? '#fffbeb' : '#fef2f2';
    const borderReason = isCustCancel ? '#fde68a' : '#fee2e2';

    box.className = '';
    box.style.background = '#ffffff';
    box.style.border = isCustCancel ? '2px solid #f59e0b' : '2px solid #ef4444';
    box.style.borderRadius = '8px';
    box.style.padding = '16px';
    box.style.color = '#1f2937';
    box.style.boxShadow = '0 1px 4px rgba(0,0,0,0.06)';

    box.innerHTML = `
      <div style="display:flex; align-items:flex-start; gap:12px; text-align:left;">
        <div style="font-size:24px; color:${iconColor}; line-height:1; flex-shrink:0;">
          <i class="fa-solid ${isAutoTimeout ? 'fa-clock-rotate-left' : (isCustCancel ? 'fa-triangle-exclamation' : 'fa-circle-xmark')}"></i>
        </div>
        <div style="flex:1;">
          <div style="font-size:14px; font-weight:800; color:${titleColor};">
            ${cancelTitle}
          </div>
          <div style="margin-top:8px; background:${bgReason}; border:1px solid ${borderReason}; border-radius:6px; padding:8px 12px; font-size:13px; color:#374151;">
            <strong>Lý do hủy đơn:</strong> <span style="color:${titleColor}; font-weight:700;">${escapeHtml(cleanReason)}</span>
          </div>
          <div style="margin-top:10px; font-size:12.5px; color:#4b5563; line-height:1.5;">
            Quý khách có nhu cầu đặt lại mẫu xe hoặc cần hỗ trợ, vui lòng liên hệ Hotline / Zalo: <strong style="color:#dc2626; font-size:13px;">0981.903.400</strong>.
          </div>
          <div style="margin-top:12px; display:flex; gap:8px; flex-wrap:wrap;">
            <a href="tel:0981903400" class="btn btn-sm" style="background:#dc2626; color:#ffffff; border:none; padding:7px 14px; border-radius:6px; font-size:12px; font-weight:700; text-decoration:none; display:inline-flex; align-items:center; gap:6px;">
              <i class="fa-solid fa-phone"></i> Gọi Hotline 0981.903.400
            </a>
            <a href="https://zalo.me/0981903400" target="_blank" class="btn btn-sm" style="background:#ffffff; color:#0284c7; border:1px solid #0284c7; padding:7px 14px; border-radius:6px; font-size:12px; font-weight:700; text-decoration:none; display:inline-flex; align-items:center; gap:6px;">
              <i class="fa-solid fa-comments"></i> Nhắn Zalo Hỗ Trợ
            </a>
          </div>
        </div>
      </div>
    `;
    return;
  }

  if (!isApproved && ord.paymentStatus !== 'PAID' && ord.paymentStatus !== 'PARTIALLY_PAID') {
    return;
  }

  const isPreOrderOriginal = Boolean(ord.wasPreOrder || ord.hasPreOrder || ord.HasPreOrder);
  const isStockArrived = Boolean(ord.isStockArrived || ord.preOrderNotified || ord.PreOrderNotified) || (isPreOrderOriginal && ['PREPARING', 'SHIPPING', 'DELIVERED'].includes(status));
  const isWaitingPreOrder = isPreOrderOriginal && !isStockArrived;

  box.className = '';
  box.style.background = isWaitingPreOrder ? '#f5f3ff' : '#ecfdf5';
  box.style.border = isWaitingPreOrder ? '2px solid #a855f7' : '2px solid #10b981';
  box.style.borderRadius = '10px';
  box.style.padding = '14px';
  box.style.color = isWaitingPreOrder ? '#5b21b6' : '#065f46';

  if (isWaitingPreOrder) {
    box.innerHTML = `
      <div style="display:flex; align-items:flex-start; gap:10px; text-align:left;">
        <div style="font-size:26px; color:#7c3aed; line-height:1;"><i class="fa-solid fa-clock"></i></div>
        <div style="flex:1;">
          <div style="font-size:14px; font-weight:900; color:#6d28d9; text-transform:uppercase;">
            ⏳ ĐÃ XÁC NHẬN ĐẶT CỌC PRE-ORDER #${escapeHtml(code)} THÀNH CÔNG!
          </div>
          <div style="font-size:12px; color:#5b21b6; margin-top:3px;">
            Trạng thái: <strong>${escapeHtml(ord.statusLabel || status)}</strong> | Thanh toán: <strong>${escapeHtml(ord.paymentStatusLabel || ord.paymentStatus)}</strong>
          </div>
          <div style="margin-top:8px; background:#ffffff; border:1px solid #ddd6fe; border-radius:8px; padding:10px 12px; font-size:12.5px; color:#4c1d95; line-height:1.5;">
            Cửa hàng Mini GT Biên Hòa đã ghi nhận suất cọc xe của bạn. Admin sẽ chủ động gửi thông báo qua <strong>Zalo</strong>, <strong>Email</strong> hoặc <strong>gọi điện thoại trực tiếp</strong> vào số điện thoại của bạn trong thời gian sắp tới ngay khi lô hàng mô hình cập bến tại cửa hàng Biên Hòa. Sau đó cửa hàng sẽ đóng gói chống sốc và bàn giao SPX Express kèm mã vận đơn gửi đến bạn.
          </div>
          ${trackingCode ? `
            <div style="margin-top:10px; background:#fff7ed; border:1.5px solid #fb923c; border-radius:8px; padding:10px 12px; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
              <div>
                <div style="font-size:10.5px; font-weight:800; color:#c2410c; text-transform:uppercase;">
                  <i class="fa-solid fa-truck-fast"></i> MÃ VẬN ĐƠN SPX EXPRESS ĐÃ ĐƯỢC CẤP:
                </div>
                <div style="font-family:monospace; font-size:17px; font-weight:900; color:#ea580c; letter-spacing:0.5px;">
                  ${escapeHtml(trackingCode)}
                </div>
              </div>
              <div style="display:flex; gap:6px;">
                <button type="button" class="btn btn-sm btn-outline" style="border-color:#fdba74; color:#ea580c; background:#fff; font-size:11.5px; padding:4px 10px;" onclick="copyToClipboard('${escapeHtml(trackingCode)}', 'Đã sao chép mã SPX: ${escapeHtml(trackingCode)}')">
                  <i class="fa-regular fa-copy"></i> Sao chép mã SPX
                </button>
                <a href="https://spx.vn/vi" target="_blank" class="btn btn-sm btn-primary" style="background:#ea580c; border-color:#ea580c; font-size:11.5px; padding:4px 10px; text-decoration:none;">
                  Tra cứu SPX.vn ↗
                </a>
              </div>
            </div>
          ` : ''}
        </div>
      </div>
    `;
  } else if (isPreOrderOriginal && isStockArrived) {
    box.innerHTML = `
      <div style="display:flex; align-items:flex-start; gap:10px; text-align:left;">
        <div style="font-size:26px; color:#059669; line-height:1;"><i class="fa-solid fa-boxes-packing"></i></div>
        <div style="flex:1;">
          <div style="font-size:14px; font-weight:900; color:#047857; text-transform:uppercase;">
            <i class="fa-solid fa-boxes-packing" style="margin-right:4px;"></i> LÔ HÀNG PRE-ORDER ĐÃ VỀ KHO BIÊN HÒA #${escapeHtml(code)}!
          </div>
          <div style="font-size:12px; color:#065f46; margin-top:3px;">
            Trạng thái hiện tại: <strong>${escapeHtml(ord.statusLabel || status)}</strong> | Thanh toán: <strong>${escapeHtml(ord.paymentStatusLabel || ord.paymentStatus)}</strong>
          </div>
          <div style="margin-top:8px; background:#ffffff; border:1px solid #a7f3d0; border-radius:8px; padding:10px 12px; font-size:12.5px; color:#065f46; line-height:1.5;">
            Lô xe mô hình đặt trước của bạn đã <strong>chính thức cập bến kho Biên Hòa</strong> và chuyển sang trạng thái <strong>hàng có sẵn</strong>. Đội ngũ cửa hàng đang kiểm tra chất lượng và bọc 4 lớp bóng khí chống sốc để bàn giao sớm nhất cho SPX Express.
          </div>
          ${trackingCode ? `
            <div style="margin-top:10px; background:#fff7ed; border:1.5px solid #fb923c; border-radius:8px; padding:10px 12px; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
              <div>
                <div style="font-size:10.5px; font-weight:800; color:#c2410c; text-transform:uppercase;">
                  <i class="fa-solid fa-truck-fast"></i> MÃ VẬN ĐƠN SPX EXPRESS ĐÃ ĐƯỢC CẤP:
                </div>
                <div style="font-family:monospace; font-size:17px; font-weight:900; color:#ea580c; letter-spacing:0.5px;">
                  ${escapeHtml(trackingCode)}
                </div>
              </div>
              <div style="display:flex; gap:6px;">
                <button type="button" class="btn btn-sm btn-outline" style="border-color:#fdba74; color:#ea580c; background:#fff; font-size:11.5px; padding:4px 10px;" onclick="copyToClipboard('${escapeHtml(trackingCode)}', 'Đã sao chép mã SPX: ${escapeHtml(trackingCode)}')">
                  <i class="fa-regular fa-copy"></i> Sao chép mã SPX
                </button>
                <a href="https://spx.vn/vi" target="_blank" class="btn btn-sm btn-primary" style="background:#ea580c; border-color:#ea580c; font-size:11.5px; padding:4px 10px; text-decoration:none;">
                  Tra cứu SPX.vn ↗
                </a>
              </div>
            </div>
          ` : `
            <div style="margin-top:6px; font-size:11.5px; color:#047857;">
              Kiện xe của bạn đang được đóng gói chống sốc 4 lớp. Mã vận đơn SPX Express sẽ hiển thị ngay khi bưu tá nhận kiện!
            </div>
          `}
        </div>
      </div>
    `;
  } else {
    box.innerHTML = `
      <div style="display:flex; align-items:flex-start; gap:10px; text-align:left;">
        <div style="font-size:26px; color:#059669; line-height:1;"><i class="fa-solid fa-circle-check"></i></div>
        <div style="flex:1;">
          <div style="font-size:14px; font-weight:900; color:#047857; text-transform:uppercase;">
            🎉 ADMIN ĐÃ DUYỆT ĐƠN HÀNG #${escapeHtml(code)} CỦA BẠN!
          </div>
          <div style="font-size:12px; color:#065f46; margin-top:3px;">
            Trạng thái hiện tại: <strong>${escapeHtml(ord.statusLabel || status)}</strong> | Thanh toán: <strong>${escapeHtml(ord.paymentStatusLabel || ord.paymentStatus)}</strong>
          </div>
          ${trackingCode ? `
            <div style="margin-top:10px; background:#fff7ed; border:1.5px solid #fb923c; border-radius:8px; padding:10px 12px; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
              <div>
                <div style="font-size:10.5px; font-weight:800; color:#c2410c; text-transform:uppercase;">
                  <i class="fa-solid fa-truck-fast"></i> MÃ VẬN ĐƠN SPX EXPRESS ĐÃ ĐƯỢC CẤP:
                </div>
                <div style="font-family:monospace; font-size:17px; font-weight:900; color:#ea580c; letter-spacing:0.5px;">
                  ${escapeHtml(trackingCode)}
                </div>
              </div>
              <div style="display:flex; gap:6px;">
                <button type="button" class="btn btn-sm btn-outline" style="border-color:#fdba74; color:#ea580c; background:#fff; font-size:11.5px; padding:4px 10px;" onclick="copyToClipboard('${escapeHtml(trackingCode)}', 'Đã sao chép mã SPX: ${escapeHtml(trackingCode)}')">
                  <i class="fa-regular fa-copy"></i> Sao chép mã SPX
                </button>
                <a href="https://spx.vn/vi" target="_blank" class="btn btn-sm btn-primary" style="background:#ea580c; border-color:#ea580c; font-size:11.5px; padding:4px 10px; text-decoration:none;">
                  Tra cứu SPX.vn ↗
                </a>
              </div>
            </div>
          ` : `
            <div style="margin-top:6px; font-size:11.5px; color:#047857;">
              Kiện xe của bạn đang được đóng gói chống sốc 4 lớp. Mã vận đơn SPX Express sẽ hiển thị ngay khi bưu tá nhận kiện!
            </div>
          `}
        </div>
      </div>
    `;
  }
}

// Giữ lại hàm cũ để fallback nếu có nơi nào gọi
async function submitOrder() {
  await handleCheckoutSubmit();
}

let paymentPollInterval = null;

function copyToClipboard(text, successMsg = 'Đã sao chép vào bộ nhớ tạm!') {
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text).then(() => {
      showToast(successMsg, 'success');
    }).catch(() => {
      fallbackCopyText(text, successMsg);
    });
  } else {
    fallbackCopyText(text, successMsg);
  }
}

function fallbackCopyText(text, successMsg) {
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.style.position = 'fixed';
  ta.style.left = '-9999px';
  document.body.appendChild(ta);
  ta.select();
  try {
    document.execCommand('copy');
    showToast(successMsg, 'success');
  } catch (err) {
    showToast('Vui lòng chọn và sao chép thủ công: ' + text, 'info');
  }
  document.body.removeChild(ta);
}


async function triggerInstantPayOSCheck(orderCode) {
  if (!orderCode) return;
  const paymentAcknowledgedKey = `STEP4_PAID_CONFIRMED`;
  const isAlreadyNotified = hasOrderEventBeenAcknowledged(orderCode, paymentAcknowledgedKey) ||
                            hasOrderEventBeenAcknowledged(orderCode, `STEP4_PAID_PAID_CONFIRMED`);

  showToast('Đang kết nối cổng PayOS & MB Bank để kiểm tra giao dịch tức thì...', 'info');
  try {
    const json = await safeFetch(`/api/orders/check-status/${encodeURIComponent(orderCode)}`);
    if (json && json.success && json.data) {
      const ord = api.normalizeOrderObject ? api.normalizeOrderObject(json.data) : json.data;
      updateLiveStep4OrderStatus(ord);
      const isPaid = ord.paymentStatus === 'PAID' || ord.paymentStatus === 'PARTIALLY_PAID';
      const isConfirmed = ord.status === 'CONFIRMED' || ord.status === 'PREPARING' || ord.status === 'SHIPPING' || ord.status === 'DELIVERED';
      if (isPaid || isConfirmed) {
        showToast(`🎉 Đơn hàng #${orderCode} đã được xác nhận thanh toán thành công!`, 'success');
        if (typeof triggerConfetti === 'function') triggerConfetti();
        // Ẩn panel QR nếu đang mở trong "Đơn hàng của tôi"
        const p = document.getElementById(`qrPanel_${orderCode}`);
        if (p) {
          p.style.display = 'none';
          if (window._openCustomerQrPanels) window._openCustomerQrPanels.delete(orderCode);
        }
        if (typeof stopCustomerOrderQrPolling === 'function') stopCustomerOrderQrPolling(orderCode);
        if (typeof loadMyOrdersList === 'function') {
          loadMyOrdersList(true);
        }
      } else {
        showToast('Hệ thống ngân hàng đang chuyển tiền. Vui lòng đợi trong 5 - 15 giây, hệ thống sẽ tự động khớp lệnh ngay!', 'info');
      }
    }
  } catch (err) {
    showToast('Đang chờ tín hiệu xác nhận từ cổng thanh toán PayOS / MB Bank...', 'info');
  }
}
window.triggerInstantPayOSCheck = triggerInstantPayOSCheck;

let _paymentPollInFlight = false;

async function pollStep4PaymentOnce(orderCode) {
  if (!orderCode || _paymentPollInFlight) return;
  if (typeof document !== 'undefined' && document.hidden) return;
  if (!document.getElementById('checkoutModal')?.classList.contains('active') || activeStep4OrderCode !== orderCode) {
    if (paymentPollInterval) {
      clearInterval(paymentPollInterval);
      paymentPollInterval = null;
    }
    return;
  }
  _paymentPollInFlight = true;
  try {
    const json = await safeFetch(`/api/orders/check-status/${encodeURIComponent(orderCode)}`);
    if (json && json.success && json.data) {
      const ord = api.normalizeOrderObject ? api.normalizeOrderObject(json.data) : json.data;
      updateLiveStep4OrderStatus(ord);
      if (ord.trackingCode && ord.status === 'SHIPPING') {
        clearInterval(paymentPollInterval);
        paymentPollInterval = null;
      }
    }
  } catch (e) {
  } finally {
    _paymentPollInFlight = false;
  }
}

function startPaymentPolling(orderCode) {
  if (!orderCode) return;
  if (paymentPollInterval) clearInterval(paymentPollInterval);

  if (!window.__step4PaymentVisBound && typeof document !== 'undefined') {
    window.__step4PaymentVisBound = true;
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden && activeStep4OrderCode && document.getElementById('checkoutModal')?.classList.contains('active')) {
        pollStep4PaymentOnce(activeStep4OrderCode);
      }
    });
  }

  paymentPollInterval = setInterval(() => {
    pollStep4PaymentOnce(orderCode);
  }, 5000);
}

function handleOrderSuccess(order) {
  renderCheckoutStep4(order);
}

function getOrderVerificationPhone(orderCode) {
  const ord = typeof findOrderInCustomerMemory === 'function' ? findOrderInCustomerMemory(orderCode) : null;
  const ordPhone = ord?.Phone || ord?.phone || ord?.customer?.phone || '';
  if (ordPhone && !String(ordPhone).includes('*')) return String(ordPhone).trim();
  if (currentUser?.phone) return String(currentUser.phone).trim();
  try {
    return (
      localStorage.getItem('minigt_customer_phone') ||
      localStorage.getItem('minigt_last_phone') ||
      ''
    ).trim();
  } catch (_) {
    return '';
  }
}

async function uploadUserReceipt(orderCode) {
  const input = document.getElementById(`receiptInput_${orderCode}`) || document.getElementById('userReceiptInput');
  const receiptImage = input ? input.value.trim() : '';
  if (!receiptImage) {
    showToast('Vui lòng nhập đường dẫn ảnh hoặc mã giao dịch biên lai!', 'error');
    return;
  }

  try {
    const verifyPhone = getOrderVerificationPhone(orderCode);
    const headers = { 'Content-Type': 'application/json' };
    if (currentToken) headers['Authorization'] = `Bearer ${currentToken}`;

    const json = await safeFetch('/api/orders/upload-receipt', {
      method: 'POST',
      headers,
      body: JSON.stringify({ orderCode, receiptImage, verifyPhone })
    });
    if (json && json.success) {
      showToast(json.message || 'Đã gửi biên lai thành công!', 'success');
      if (input) input.disabled = true;
    } else {
      showToast(json?.message || 'Không thể gửi biên lai lên máy chủ. Vui lòng thử lại!', 'error');
    }
  } catch (err) {
    showToast(err?.message || 'Mất kết nối máy chủ: Biên lai chưa được đồng bộ. Vui lòng thử lại khi có mạng!', 'error');
  }
}

// =====================================================================
// =====================================================================
// 12. ĐĂNG NHẬP / ĐĂNG KÝ HỘI VIÊN & HỒ SƠ COLLECTOR CLUB PASS
// =====================================================================
const DEFAULT_USER_AVATAR = 'image/anh-clone.jpg';

function openAuthModal(defaultTab = 'login') {
  const modal = document.getElementById('authModal');
  if (!modal) return;
  const loginPwd = document.getElementById('loginPassword');
  if (loginPwd) {
    loginPwd.value = '';
    loginPwd.type = 'password';
    const eye = loginPwd.parentElement?.querySelector('.pwd-toggle-btn i');
    if (eye) eye.className = 'fa-regular fa-eye';
  }
  switchAuthTab(defaultTab);
  modal.classList.add('active');
  setTimeout(() => {
    const focusId = defaultTab === 'register' ? 'regFullName' : (defaultTab === 'forgot' ? 'forgotEmail' : 'loginEmail');
    const el = document.getElementById(focusId);
    if (el && !el.value) el.focus();
  }, 80);
}

function switchAuthTab(tab) {
  const tabLogin = document.getElementById('tabBtnLogin');
  const tabRegister = document.getElementById('tabBtnRegister');
  const tabsNav = document.getElementById('authTabsNav');
  const socialWrapper = document.getElementById('authSocialWrapper');
  const formLogin = document.getElementById('authFormLogin');
  const formRegister = document.getElementById('authFormRegister');
  const formForgot = document.getElementById('authFormForgot');
  const title = document.getElementById('authModalTitle');
  const subtitle = document.getElementById('authModalSubtitle');

  // Reset errors and hints
  document.querySelectorAll('.auth-field-hint, .field-error-text').forEach(el => el.textContent = '');

  if (tab === 'login') {
    tabLogin?.classList.add('active');
    tabRegister?.classList.remove('active');
    if (tabsNav) tabsNav.style.display = 'flex';
    if (socialWrapper) socialWrapper.style.display = 'block';
    if (formLogin) formLogin.style.display = 'flex';
    if (formRegister) formRegister.style.display = 'none';
    if (formForgot) formForgot.style.display = 'none';
    if (title) title.textContent = 'Đăng Nhập Tài Khoản';
    if (subtitle) subtitle.textContent = 'Quản lý đơn cọc xe, tự động điền địa chỉ giao hàng và theo dõi vận đơn SPX Express.';
  } else if (tab === 'register') {
    tabRegister?.classList.add('active');
    tabLogin?.classList.remove('active');
    if (tabsNav) tabsNav.style.display = 'flex';
    if (socialWrapper) socialWrapper.style.display = 'block';
    if (formRegister) formRegister.style.display = 'flex';
    if (formLogin) formLogin.style.display = 'none';
    if (formForgot) formForgot.style.display = 'none';
    if (title) title.textContent = 'Đăng Ký Hội Viên Mới';
    if (subtitle) subtitle.textContent = 'Tạo tài khoản nhanh, sau đó bổ sung địa chỉ giao hàng SPX Express để tự động điền khi mua xe.';
  } else if (tab === 'forgot') {
    if (tabsNav) tabsNav.style.display = 'none';
    if (socialWrapper) socialWrapper.style.display = 'none';
    if (formLogin) formLogin.style.display = 'none';
    if (formRegister) formRegister.style.display = 'none';
    if (formForgot) {
      formForgot.style.display = 'flex';
      // Tự động sao chép email từ ô đăng nhập nếu người dùng đã gõ trước đó
      const loginEmailInput = document.getElementById('loginEmail');
      const forgotEmailInput = document.getElementById('forgotEmail');
      if (loginEmailInput && forgotEmailInput && loginEmailInput.value.trim() && !forgotEmailInput.value.trim()) {
        forgotEmailInput.value = loginEmailInput.value.trim();
      }
      // Reset OTP step
      const otpArea = document.getElementById('forgotStepOtpArea');
      const submitText = document.getElementById('btnForgotSubmitText');
      const otpInput = document.getElementById('forgotOtpInput');
      const newPwdInput = document.getElementById('forgotNewPassword');
      if (otpArea) otpArea.style.display = 'none';
      if (otpInput) otpInput.value = '';
      if (newPwdInput) newPwdInput.value = '';
      if (submitText) submitText.textContent = 'GỬI MÃ KHÔI PHỤC OTP';
    }
    if (title) title.textContent = 'Khôi Phục Mật Khẩu';
    if (subtitle) subtitle.textContent = 'Nhập email hoặc số điện thoại đã đăng ký để nhận mã OTP tạo lại mật khẩu.';
  }
}

function toggleAuthPasswordVisibility(inputId, btn) {
  const input = document.getElementById(inputId);
  if (!input) return;
  const isPwd = input.type === 'password';
  input.type = isPwd ? 'text' : 'password';
  if (btn) {
    const icon = btn.querySelector('i');
    if (icon) {
      icon.className = isPwd ? 'fa-regular fa-eye-slash' : 'fa-regular fa-eye';
    }
  }
}

function updatePasswordStrength(val) {
  const fill = document.getElementById('pwdBarFill');
  const label = document.getElementById('pwdMeterLabel');
  if (!label) return;

  if (!val || val.length === 0) {
    if (fill) {
      fill.style.width = '0%';
      fill.style.backgroundColor = '#ef4444';
    }
    label.textContent = 'Độ bảo mật: Tối thiểu 6 ký tự';
    label.style.color = '#64748b';
    return;
  }

  let score = 0;
  if (val.length >= 6) score++;
  if (val.length >= 8 && /[0-9]/.test(val)) score++;
  if (val.length >= 10 && /[A-Z]/.test(val) && /[^A-Za-z0-9]/.test(val)) score++;

  if (score === 0 || val.length < 6) {
    if (fill) {
      fill.style.width = '25%';
      fill.style.backgroundColor = '#ef4444';
    }
    label.textContent = 'Độ bảo mật: Quá ngắn (< 6 ký tự)';
    label.style.color = '#ef4444';
  } else if (score === 1) {
    if (fill) {
      fill.style.width = '45%';
      fill.style.backgroundColor = '#ef4444';
    }
    label.textContent = 'Độ bảo mật: Yếu (hãy thêm số hoặc chữ hoa)';
    label.style.color = '#ef4444';
  } else if (score === 2) {
    if (fill) {
      fill.style.width = '75%';
      fill.style.backgroundColor = '#f59e0b';
    }
    label.textContent = 'Độ bảo mật: Tốt & Đạt chuẩn';
    label.style.color = '#f59e0b';
  } else {
    if (fill) {
      fill.style.width = '100%';
      fill.style.backgroundColor = '#10b981';
    }
    label.textContent = 'Độ bảo mật: Rất mạnh & an toàn tuyệt đối!';
    label.style.color = '#10b981';
  }
}

function checkPasswordMatch() {
  const pwd = document.getElementById('regPassword')?.value || '';
  const confirmPwd = document.getElementById('regConfirmPassword')?.value || '';
  const confirmInput = document.getElementById('regConfirmPassword');
  if (!confirmInput) return;

  if (!confirmPwd) {
    confirmInput.style.borderColor = '#e2e8f0';
    return;
  }
  if (pwd === confirmPwd) {
    confirmInput.style.borderColor = '#10b981';
  } else {
    confirmInput.style.borderColor = '#ef4444';
  }
}

function fillDemoAccount(email, password) {
  switchAuthTab('login');
  const emailInput = document.getElementById('loginEmail');
  const pwdInput = document.getElementById('loginPassword');
  if (emailInput && pwdInput) {
    emailInput.value = email;
    pwdInput.value = password;
    emailInput.focus();
    showToast(`Đã điền tài khoản mẫu: ${email}`, 'info');
  }
}

let currentLoginMode = 'password';

// No-op for backward compatibility
function switchLoginMode(mode) {
  currentLoginMode = 'password';
}

async function handleLocalLogin(e) {
  e.preventDefault();
  const emailInput = document.getElementById('loginEmail');
  const pwdInput = document.getElementById('loginPassword');
  const rememberCheckbox = document.getElementById('loginRemember');
  const emailError = document.getElementById('loginEmailError');
  const pwdError = document.getElementById('loginPasswordError');
  const btnSubmit = document.getElementById('btnLoginSubmit');

  if (emailError) emailError.textContent = '';
  if (pwdError) pwdError.textContent = '';

  const identifier = emailInput ? emailInput.value.trim() : '';
  const rememberMe = rememberCheckbox ? rememberCheckbox.checked : true;

  if (!identifier) {
    if (emailError) emailError.textContent = 'Vui lòng nhập email hoặc số điện thoại của bạn';
    emailInput?.focus();
    return;
  }

  const password = pwdInput ? pwdInput.value : '';
  if (!password) {
    if (pwdError) pwdError.textContent = 'Vui lòng nhập mật khẩu';
    pwdInput?.focus();
    return;
  }

  const originalBtnHtml = btnSubmit ? btnSubmit.innerHTML : '';
  if (btnSubmit) {
    btnSubmit.disabled = true;
    btnSubmit.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> <span>Đang xác thực...</span>';
  }

  try {
    const json = await safeFetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: identifier, password, rememberMe })
    });

    if (json && json.success && json.user) {
      loginSuccess(json.user, json.token, rememberMe, password);
    } else {
      const errMsg = json?.message || json?.error || 'Đăng nhập không thành công!';
      if (json?.code === 'WRONG_PASSWORD' && pwdError) {
        pwdError.textContent = errMsg;
        pwdInput?.focus();
      } else if (json?.code === 'OAUTH_ACCOUNT_NO_PASSWORD') {
        if (pwdError) pwdError.textContent = errMsg;
        const ggBtn = document.getElementById('googleLoginBtn');
        if (ggBtn) {
          ggBtn.style.boxShadow = '0 0 0 3px rgba(66, 133, 244, 0.45)';
          setTimeout(() => { if (ggBtn) ggBtn.style.boxShadow = ''; }, 3500);
        }
      } else if (emailError) {
        emailError.textContent = errMsg;
        emailInput?.focus();
      }
      showToast(errMsg, 'error');
    }
  } catch (err) {
    console.error('[AUTH LOGIN ERROR]:', err);
    showToast(err.message || 'Không thể kết nối đến máy chủ xác thực. Vui lòng thử lại!', 'error');
  } finally {
    if (btnSubmit) {
      btnSubmit.disabled = false;
      btnSubmit.innerHTML = originalBtnHtml;
    }
  }
}

async function handleLocalRegister(e) {
  e.preventDefault();
  const fullName = document.getElementById('regFullName')?.value.trim();
  const email = document.getElementById('regEmail')?.value.trim();
  const phone = document.getElementById('regPhone')?.value.trim();
  const password = document.getElementById('regPassword')?.value;
  const confirmPassword = document.getElementById('regConfirmPassword')?.value;
  const termsCheckbox = document.getElementById('regTerms');
  const btnSubmit = document.getElementById('btnRegisterSubmit');

  if (!fullName || !email || !phone || !password) {
    showToast('Vui lòng điền đầy đủ các trường thông tin bắt buộc (*)!', 'error');
    return;
  }

  // Kiểm tra email hợp lệ
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(email)) {
    showToast('Địa chỉ email không đúng định dạng (ví dụ: ten@gmail.com)!', 'error');
    document.getElementById('regEmail')?.focus();
    return;
  }

  // Kiểm tra số điện thoại (10 - 11 số)
  const cleanPhone = phone.replace(/\D/g, '');
  if (cleanPhone.length < 10 || cleanPhone.length > 11) {
    showToast('Số điện thoại phải từ 10 đến 11 chữ số để SPX Express liên hệ phát hàng!', 'error');
    document.getElementById('regPhone')?.focus();
    return;
  }

  // Kiểm tra mật khẩu
  if (password.length < 6) {
    showToast('Mật khẩu phải có tối thiểu 6 ký tự để bảo mật tài khoản!', 'error');
    document.getElementById('regPassword')?.focus();
    return;
  }

  if (password !== confirmPassword) {
    showToast('Mật khẩu xác nhận không trùng khớp!', 'error');
    document.getElementById('regConfirmPassword')?.focus();
    return;
  }

  if (termsCheckbox && !termsCheckbox.checked) {
    showToast('Vui lòng tích đồng ý với Điều khoản dịch vụ và Chính sách bảo mật!', 'info');
    return;
  }

  const originalBtnHtml = btnSubmit ? btnSubmit.innerHTML : '';
  if (btnSubmit) {
    btnSubmit.disabled = true;
    btnSubmit.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> <span>Đang tạo tài khoản...</span>';
  }

  try {
    const json = await safeFetch('/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ fullName, email, phone: cleanPhone, password, avatarUrl: DEFAULT_USER_AVATAR })
    });

    if (json && json.success) {
      const userObj = Object.assign({}, json.user, {
        avatarUrl: json.user?.avatarUrl || DEFAULT_USER_AVATAR,
        tier: json.user?.tier || 'Collector',
        points: json.user?.points ?? 100
      });
      loginSuccess(userObj, json.token, true, password, { justRegistered: true });
    } else {
      const errMsg = json?.message || json?.error || 'Đăng ký không thành công!';
      showToast(errMsg, 'error', 5000);
      const regEmail = document.getElementById('regEmail');
      if (regEmail && (errMsg.toLowerCase().includes('email') || json?.code === 'USER_EXISTS')) {
        regEmail.focus();
        regEmail.style.borderColor = '#ef4444';
        setTimeout(() => { if (regEmail) regEmail.style.borderColor = ''; }, 3500);
      }
    }
  } catch (err) {
    console.error('[AUTH REGISTER ERROR]:', err);
    showToast(err.message || 'Có lỗi xảy ra trong quá trình đăng ký tài khoản!', 'error');
  } finally {
    if (btnSubmit) {
      btnSubmit.disabled = false;
      btnSubmit.innerHTML = originalBtnHtml;
    }
  }
}

// =====================================================================
// KHÔI PHỤC MẬT KHẨU (GỬI MÃ OTP TỰ ĐỘNG VỀ GMAIL)
// =====================================================================
async function handleForgotPassword(e) {
  e.preventDefault();
  const emailInput = document.getElementById('forgotEmail');
  const otpArea = document.getElementById('forgotStepOtpArea');
  const otpNoticeText = document.getElementById('forgotOtpNoticeText');
  const otpInput = document.getElementById('forgotOtpInput');
  const newPwdInput = document.getElementById('forgotNewPassword');
  const submitText = document.getElementById('btnForgotSubmitText');
  const email = emailInput ? emailInput.value.trim() : '';

  if (!email) {
    showToast('Vui lòng nhập Email hoặc Số điện thoại tài khoản của bạn!', 'error');
    emailInput?.focus();
    return;
  }

  const submitBtn = document.getElementById('btnForgotSubmit');
  if (submitBtn && submitBtn.disabled) return;

  // Bước 1: Gửi mã OTP xác thực tự động về Gmail
  if (!otpArea || otpArea.style.display === 'none') {
    const originalText = submitText ? submitText.textContent : 'GỬI MÃ KHÔI PHỤC OTP';
    if (submitBtn) submitBtn.disabled = true;
    if (submitText) submitText.textContent = 'ĐANG GỬI MÃ VỀ GMAIL...';
    try {
      const json = await safeFetch('/api/auth/forgot', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email })
      });
      if (json && json.success) {
        delete json.otp;
        delete json.devOtp;
        otpArea.style.display = 'block';
        if (submitText) submitText.textContent = 'XÁC NHẬN ĐẶT LẠI MẬT KHẨU';

        if (otpNoticeText) {
          otpNoticeText.innerHTML = `
            <div style="display:flex; align-items:flex-start; gap:8px;">
              <i class="fa-solid fa-envelope-circle-check" style="color:#059669; font-size:18px; margin-top:2px; flex-shrink:0;"></i>
              <div>
                <strong style="color:#0f172a; font-size:13px;">Mã xác thực OTP đã được gửi về Gmail của bạn!</strong><br>
                <span style="font-size:12px; color:#475569; line-height:1.45;">
                  Hệ thống đã gửi mã 6 chữ số tới hộp thư <strong>${escapeHtml(json.email || email)}</strong>. Vui lòng mở Gmail (kiểm tra cả Hộp thư đến và Thư mục Spam) để lấy mã và nhập vào ô bên dưới.
                </span>
              </div>
            </div>
          `;
        }
        if (otpInput) {
          otpInput.value = '';
          otpInput.placeholder = 'Nhập mã 6 số từ Gmail...';
          otpInput.focus();
        }
        if (newPwdInput) {
          newPwdInput.value = '';
        }

        let toastMsg = json.message || '';
        if (!toastMsg || toastMsg.includes('tự động điền') || toastMsg.includes('Mã OTP khôi phục') || toastMsg.includes('Mã dự phòng')) {
          toastMsg = `Mã xác thực OTP đã được gửi tới Gmail (${escapeHtml(json.email || email)}). Vui lòng mở Gmail để lấy mã!`;
        }
        showToast(toastMsg, 'success');
      } else {
        if (submitText) submitText.textContent = originalText;
        showToast(json?.message || 'Không thể gửi mã OTP, vui lòng kiểm tra lại địa chỉ email!', 'error');
      }
    } catch (err) {
      if (submitText) submitText.textContent = originalText;
      showToast(err.message || 'Có lỗi kết nối khi gửi mã OTP về Gmail. Vui lòng thử lại!', 'error');
    } finally {
      if (submitBtn) submitBtn.disabled = false;
    }
    return;
  }

  // Bước 2: Xác nhận OTP từ Gmail và đặt mật khẩu mới
  const otp = otpInput ? otpInput.value.trim() : '';
  const newPassword = newPwdInput ? newPwdInput.value : '';

  if (!otp || otp.length !== 6) {
    showToast('Vui lòng mở Gmail và nhập đúng mã xác thực OTP gồm 6 chữ số!', 'error');
    otpInput?.focus();
    return;
  }
  if (!newPassword || newPassword.length < 6) {
    showToast('Vui lòng nhập mật khẩu mới tối thiểu 6 ký tự!', 'error');
    newPwdInput?.focus();
    return;
  }

  const originalText = submitText ? submitText.textContent : 'XÁC NHẬN ĐẶT LẠI MẬT KHẨU';
  if (submitBtn) submitBtn.disabled = true;
  if (submitText) submitText.textContent = 'ĐANG CẬP NHẬT MẬT KHẨU...';

  try {
    const json = await safeFetch('/api/auth/reset-password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, otp, newPassword })
    });
    if (json && json.success) {
      showToast('Đặt lại mật khẩu thành công! Giờ đây bạn có thể đăng nhập bằng mật khẩu mới.', 'success');

      // Đồng bộ trạng thái đã cài mật khẩu vào Shared Users (không lưu mật khẩu dạng rõ)
      try {
        if (api && typeof api.getSharedUsers === 'function' && typeof api.saveSharedUsers === 'function') {
          const uList = api.getSharedUsers();
          const cleanIdent = email.replace(/\s+/g, '');
          const uItem = uList.find(u => (u.email && u.email.toLowerCase() === email.toLowerCase()) || (u.phone && u.phone.replace(/\D/g, '') === cleanIdent.replace(/\D/g, '')));
          if (uItem) {
            delete uItem.password;
            uItem.hasPassword = true;
            if (uItem.authProvider === 'google') uItem.authProvider = 'google+local';
            api.saveSharedUsers(uList);
          }
        }
      } catch (_) {}

      switchAuthTab('login');
      const loginEmail = document.getElementById('loginEmail');
      const loginPwd = document.getElementById('loginPassword');
      if (loginEmail) loginEmail.value = email;
      if (loginPwd) {
        loginPwd.value = newPassword;
      }
      const btnLoginSubmit = document.getElementById('btnLoginSubmit');
      if (btnLoginSubmit) btnLoginSubmit.focus();
    } else {
      if (submitText) submitText.textContent = originalText;
      showToast(json?.message || 'Mã OTP không chính xác hoặc đã hết hạn!', 'error');
      otpInput?.focus();
    }
  } catch (err) {
    if (submitText) submitText.textContent = originalText;
    console.error('[AUTH RESET PWD ERROR]:', err);
    showToast(err.message || 'Có lỗi xảy ra khi đặt lại mật khẩu! Vui lòng thử lại.', 'error');
  } finally {
    if (submitBtn) submitBtn.disabled = false;
  }
}

async function resendForgotOtp() {
  const emailInput = document.getElementById('forgotEmail');
  const otpNoticeText = document.getElementById('forgotOtpNoticeText');
  const otpInput = document.getElementById('forgotOtpInput');
  const email = emailInput ? emailInput.value.trim() : '';
  if (!email) {
    showToast('Vui lòng nhập Email hoặc Số điện thoại tài khoản!', 'error');
    return;
  }
  showToast('Đang gửi lại mã xác thực OTP về Gmail của bạn...', 'info');
  try {
    const json = await safeFetch('/api/auth/forgot', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email })
    });
    if (json && json.success) {
      delete json.otp;
      delete json.devOtp;
      if (otpInput) {
        otpInput.value = '';
        otpInput.placeholder = 'Nhập mã 6 số từ Gmail...';
        otpInput.focus();
      }
      if (otpNoticeText) {
        otpNoticeText.innerHTML = `
          <div style="display:flex; align-items:flex-start; gap:8px;">
            <i class="fa-solid fa-envelope-circle-check" style="color:#059669; font-size:18px; margin-top:2px; flex-shrink:0;"></i>
            <div>
              <strong style="color:#0f172a; font-size:13px;">Mã OTP mới đã được gửi tới Gmail của bạn!</strong><br>
              <span style="font-size:12px; color:#475569; line-height:1.45;">
                Vui lòng kiểm tra Hộp thư đến (hoặc Thư mục Spam) của <strong>${escapeHtml(json.email || email)}</strong> để lấy mã xác thực mới.
              </span>
            </div>
          </div>
        `;
      }
      let toastMsg = json.message || '';
      if (!toastMsg || toastMsg.includes('tự động điền') || toastMsg.includes('Mã OTP khôi phục') || toastMsg.includes('Mã dự phòng')) {
        toastMsg = `Mã OTP mới đã được gửi tới Gmail (${escapeHtml(json.email || email)}). Vui lòng mở Gmail để lấy mã!`;
      }
      showToast(toastMsg, 'success');
    } else {
      showToast(json?.message || 'Không thể gửi lại mã, vui lòng thử lại sau!', 'error');
    }
  } catch (e) {
    showToast('Lỗi gửi lại mã OTP về Gmail. Vui lòng thử lại sau!', 'error');
  }
}

// =====================================================================
// GOOGLE IDENTITY SERVICES (GSI) & GOOGLE SIGN-IN THẬT 100%
// =====================================================================
window.GOOGLE_CLIENT_ID = '670662206600-el2nstl8uokismch5grjt9f2g6m9rfdr.apps.googleusercontent.com';
let googleTokenClient = null;

function initGoogleIdentityServices() {
  const tryInitGsi = () => {
    if (typeof google === 'undefined' || !google.accounts) return false;

    // Tải Client ID cấu hình từ backend
    safeFetch('/api/auth/google/config').then(cfg => {
      if (cfg && cfg.clientId) window.GOOGLE_CLIENT_ID = cfg.clientId;
    }).catch(() => {}).finally(() => {
      const clientId = window.GOOGLE_CLIENT_ID || '670662206600-el2nstl8uokismch5grjt9f2g6m9rfdr.apps.googleusercontent.com';

      // 1. Khởi tạo Google One-Tap & Credential API
      try {
        if (google.accounts.id) {
          google.accounts.id.initialize({
            client_id: clientId,
            callback: handleGoogleCredentialResponse,
            auto_select: false,
            cancel_on_tap_outside: true
          });
        }
      } catch (err) {
        console.warn('[GSI ID Init Notice]:', err.message);
      }

      // 2. Khởi tạo Google OAuth2 Token Client (Dùng cho popup chọn Gmail chính thức)
      try {
        if (google.accounts.oauth2) {
          googleTokenClient = google.accounts.oauth2.initTokenClient({
            client_id: clientId,
            scope: 'email profile openid',
            callback: handleGoogleOAuthResponse
          });
        }
      } catch (err) {
        console.warn('[GSI OAuth2 Init Notice]:', err.message);
      }
    });

    return true;
  };

  if (!tryInitGsi()) {
    let retries = 0;
    const gTimer = setInterval(() => {
      retries++;
      if (tryInitGsi() || retries > 10) clearInterval(gTimer);
    }, 600);
  }
}

// Xử lý phản hồi OAuth2 từ cửa sổ Google chọn tài khoản Gmail thật
async function handleGoogleOAuthResponse(tokenResponse) {
  resetGoogleButtonState();

  if (!tokenResponse || tokenResponse.error) {
    if (tokenResponse?.error === 'popup_closed_by_user') {
      showToast('Bạn đã đóng cửa sổ đăng nhập Google.', 'info');
      return;
    }
    showToast('Chưa thể đăng nhập Google: ' + (tokenResponse?.error_description || tokenResponse?.error || 'Vui lòng kiểm tra quyền truy cập'), 'error');
    return;
  }

  try {
    // Lấy thông tin tài khoản thật từ Google UserInfo API
    const userinfoRes = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
      headers: { Authorization: `Bearer ${tokenResponse.access_token}` }
    });
    const profile = await userinfoRes.json();

    if (!profile || !profile.email) {
      showToast('Không lấy được địa chỉ Gmail từ Google. Vui lòng kiểm tra lại!', 'error');
      return;
    }

    // Đồng bộ tài khoản Google thật lên Supabase PostgreSQL thông qua Backend Render / Node.js
    const typedPass = (document.getElementById('loginPassword')?.value || document.getElementById('regPassword')?.value || '').trim();
    const res = await safeFetch('/api/auth/google', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        userInfo: {
          email: profile.email,
          name: profile.name || profile.given_name || profile.email.split('@')[0],
          picture: profile.picture || DEFAULT_USER_AVATAR,
          googleId: profile.sub
        },
        candidatePassword: typedPass || undefined
      })
    });

    if (res && res.success) {
      const u = res.user || res.data?.user;
      const tok = res.token || res.data?.token;
      closeModal('authModal');
      loginSuccess(u, tok, true, typedPass);
    } else {
      showToast(res?.message || 'Đăng nhập Google thất bại!', 'error');
    }
  } catch (err) {
    console.error('[Google OAuth UserInfo Error]:', err);
    showToast('Lỗi kết nối tài khoản Google: ' + err.message, 'error');
  }
}

// Xử lý JWT Credential phản hồi từ Google Identity Services (One Tap hoặc nút Google Button)
async function handleGoogleCredentialResponse(response) {
  resetGoogleButtonState();
  if (!response || !response.credential) {
    showToast('Không nhận được mã xác thực từ Google!', 'error');
    return;
  }
  const typedPass = (document.getElementById('loginPassword')?.value || document.getElementById('regPassword')?.value || '').trim();
  try {
    const res = await safeFetch('/api/auth/google', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        credential: response.credential,
        candidatePassword: typedPass || undefined
      })
    });

    if (res && res.success) {
      const u = res.user || res.data?.user;
      const tok = res.token || res.data?.token;
      closeModal('authModal');
      loginSuccess(u, tok, true, typedPass);
    } else {
      showToast(res?.message || 'Đăng nhập Google thất bại!', 'error');
    }
  } catch (err) {
    console.error('[Google Credential Error]:', err);
    showToast('Lỗi xử lý xác thực Google: ' + err.message, 'error');
  }
}

// Khôi phục trạng thái nút Google
function resetGoogleButtonState() {
  const btn = document.getElementById('googleLoginBtn');
  if (btn) {
    btn.disabled = false;
    btn.innerHTML = `
      <svg viewBox="0 0 24 24" width="20" height="20">
        <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.8-2.4 3.66v3.05h3.88c2.27-2.09 3.66-5.17 3.66-9.15z"/>
        <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.1-6.72-4.93H1.24v3.15C3.26 21.36 7.33 24 12 24z"/>
        <path fill="#FBBC05" d="M5.28 14.27c-.25-.72-.38-1.49-.38-2.27s.13-1.55.38-2.27V6.58H1.24C.45 8.15 0 9.99 0 12s.45 3.85 1.24 5.42l4.04-3.15z"/>
        <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.33 0 3.26 2.64 1.24 6.58l4.04 3.15c.95-2.83 3.6-4.98 6.72-4.98z"/>
      </svg>
      <span>Tiếp tục với tài khoản Google</span>
    `;
  }
}

// Xử lý khi người dùng nhấn nút Đăng nhập Google trên giao diện (Mở cửa sổ chọn Gmail thật của Google)
async function handleGoogleLoginClick() {
  const btn = document.getElementById('googleLoginBtn');
  if (btn) {
    btn.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> <span>Đang mở cửa sổ Google...</span>`;
    btn.disabled = true;
  }

  // 1. Nếu Google OAuth2 Token Client đã sẵn sàng, mở cửa sổ chính thức của Google
  if (googleTokenClient) {
    try {
      googleTokenClient.requestAccessToken({ prompt: 'select_account' });
      return;
    } catch (e) {
      console.warn('[GSI requestAccessToken Error]:', e);
    }
  }

  // 2. Thử khởi tạo ngay nếu thư viện Google đã nạp
  if (typeof google !== 'undefined' && google.accounts?.oauth2) {
    try {
      const clientId = window.GOOGLE_CLIENT_ID || '670662206600-el2nstl8uokismch5grjt9f2g6m9rfdr.apps.googleusercontent.com';
      googleTokenClient = google.accounts.oauth2.initTokenClient({
        client_id: clientId,
        scope: 'email profile openid',
        callback: handleGoogleOAuthResponse
      });
      googleTokenClient.requestAccessToken({ prompt: 'select_account' });
      return;
    } catch (err) {
      console.warn('[GSI Direct Init Error]:', err);
    }
  }

  // 3. Nếu chưa sẵn sàng, mở One Tap Prompt nếu có
  if (typeof google !== 'undefined' && google.accounts?.id) {
    try {
      google.accounts.id.prompt((notification) => {
        if (notification.isNotDisplayed() || notification.isSkippedMoment()) {
          resetGoogleButtonState();
          showToast('Vui lòng kiểm tra Google Client ID trong Google Cloud Console và thêm tên miền hiện tại vào Authorized JavaScript Origins.', 'warning');
        }
      });
      return;
    } catch (e) {
      console.warn('[GSI Prompt Error]:', e);
    }
  }

  resetGoogleButtonState();
  showToast('Đang tải thư viện Google Identity Services... Vui lòng thử lại sau 2 giây.', 'info');
}

function loginSuccess(user, token, rememberMe = true, rawPassword = '', options = {}) {
  // Nếu trước đó đang có một tài khoản khác đăng nhập, lưu riêng giỏ hàng/yêu thích của tài khoản cũ trước khi chuyển đổi
  const prevUserKey = currentUser ? (currentUser.userId || currentUser.id || currentUser.email) : null;
  const incomingUserKey = user ? (user.userId || user.id || user.email) : null;
  if (prevUserKey && incomingUserKey && String(prevUserKey) !== String(incomingUserKey)) {
    try {
      localStorage.setItem('minigt_cart_user_' + prevUserKey, JSON.stringify(cart || []));
      localStorage.setItem('minigt_wishlist_user_' + prevUserKey, JSON.stringify(wishlist || []));
    } catch (_) {}
  }

  const hasPassword = Boolean(
    user?.hasPassword === true ||
    user?.PasswordHash ||
    user?.passwordhash ||
    (rawPassword && String(rawPassword).trim().length >= 6) ||
    (user?.password && user.password !== 'google_oauth_pass')
  );

  const cleanUser = Object.assign({}, user, {
    role: user?.role || 'customer',
    tier: user?.tier || 'Collector',
    points: user?.points != null ? user.points : 100,
    totalSpent: Number(user?.totalSpent ?? user?.deliveredSpent ?? 0),
    deliveredSpent: Number(user?.deliveredSpent ?? user?.totalSpent ?? 0),
    totalDeposit: Number(user?.totalDeposit ?? 0),
    totalOrders: Number(user?.totalOrders ?? 0),
    hasPassword,
    avatarUrl: (!user?.avatarUrl || user.avatarUrl.includes('DoQuocThinh_anhthe')) ? DEFAULT_USER_AVATAR : user.avatarUrl
  });
  delete cleanUser.password;
  delete cleanUser.PasswordHash;
  delete cleanUser.passwordhash;

  // Xóa sạch toàn bộ khóa lưu tạm của phiên khách vãng lai hoặc tài khoản trước đó để chống rò rỉ dữ liệu đơn hàng/SĐT
  try {
    if (cleanUser.phone) {
      localStorage.setItem('minigt_customer_phone', cleanUser.phone);
    } else {
      localStorage.removeItem('minigt_customer_phone');
    }
    if (cleanUser.fullName) {
      localStorage.setItem('minigt_customer_name', cleanUser.fullName);
    } else {
      localStorage.removeItem('minigt_customer_name');
    }
    localStorage.removeItem('minigt_last_phone');
    localStorage.removeItem('minigt_my_order_codes');
    localStorage.removeItem('minigt_my_order_codes_guest');
    localStorage.removeItem('minigt_ephemeral_session');
    sessionStorage.removeItem('minigt_session_active');
    sessionStorage.removeItem('minigt_checkout_info');
    sessionStorage.removeItem('minigt_checkout_step');
  } catch (_) {}
  const loginPwdInput = document.getElementById('loginPassword');
  if (loginPwdInput) { loginPwdInput.value = ''; loginPwdInput.type = 'password'; }

  currentUser = cleanUser;
  currentToken = token;
  api.setAuthSession(token, cleanUser);

  // Đảm bảo thông tin người dùng đồng bộ vào Shared Users (tuyệt đối không lưu mật khẩu dạng rõ)
  try {
    if (api && typeof api.getSharedUsers === 'function' && typeof api.saveSharedUsers === 'function') {
      const uList = api.getSharedUsers();
      const uItem = uList.find(u => (u.userId == cleanUser.userId || u.id == cleanUser.id || (cleanUser.email && u.email && u.email.toLowerCase() === cleanUser.email.toLowerCase())));
      if (uItem) {
        delete uItem.password;
        if (hasPassword || rawPassword) {
          uItem.hasPassword = true;
        }
        api.saveSharedUsers(uList);
      }
    }
  } catch (_) {}

  // Lưu tùy chọn Remember Me (thực thi đúng khi đóng trình duyệt nếu bỏ tick)
  try {
    if (!rememberMe) {
      localStorage.setItem('minigt_ephemeral_session', '1');
      sessionStorage.setItem('minigt_session_active', '1');
    } else {
      localStorage.removeItem('minigt_ephemeral_session');
    }
  } catch (_) {}

  // Ghi đè hoàn toàn các trường thông tin Checkout theo đúng tài khoản mới (không giữ lại giá trị cũ của tài khoản trước)
  const checkoutName = document.getElementById('checkoutName');
  const checkoutEmail = document.getElementById('checkoutEmail');
  const checkoutPhone = document.getElementById('checkoutPhone');
  const checkoutAddress = document.getElementById('checkoutAddress');
  const checkoutNote = document.getElementById('checkoutNote');
  if (checkoutName) checkoutName.value = cleanUser.fullName || '';
  if (checkoutEmail) checkoutEmail.value = cleanUser.email || '';
  if (checkoutPhone) checkoutPhone.value = cleanUser.phone || '';
  if (checkoutAddress) checkoutAddress.value = cleanUser.address || '';
  if (checkoutNote) checkoutNote.value = cleanUser.deliveryNote || '';
  checkoutStep2ConfirmedSnapshot = null;
  if (checkoutVnAddressSelector) {
    checkoutVnAddressSelector.setValue(cleanUser);
  }

  // Reset sạch sẽ bộ nhớ cache đơn hàng, voucher VIP & trạng thái của phiên cũ
  myOrdersCache = [];
  customerOrderStateSnapshot = {};
  _customerOrdersLiveHydratedUserKey = null;
  if (window._expandedCustomerOrderCodes) window._expandedCustomerOrderCodes.clear();
  customerNotificationsState = {
    unreadCount: 0,
    unreadOrderIds: [],
    unreadByOrderCode: {},
    notifications: [],
    lastFetchedAt: 0
  };
  activeStep4OrderCode = null;
  checkoutAppliedVoucher = null;
  window._lastMyOrdersRenderSnapshot = '';
  if (window._openCustomerQrPanels && typeof window._openCustomerQrPanels.clear === 'function') {
    window._openCustomerQrPanels.clear();
  }
  const myOrdersContent = document.getElementById('myOrdersModalContent');
  if (myOrdersContent) myOrdersContent.innerHTML = '';

  if (typeof fetchCustomerNotificationsFromDb === 'function') {
    fetchCustomerNotificationsFromDb().catch(() => {});
  }
  if (typeof fetchCustomerOrdersUnified === 'function') {
    fetchCustomerOrdersUnified({ isInitialHydration: true }).then(orders => {
      if (Array.isArray(orders)) {
        myOrdersCache = orders;
        updateUserHeaderUI();
        if (document.getElementById('myOrdersModal')?.classList.contains('active') && myOrdersContent) {
          renderMyOrdersCenterUI(myOrdersContent);
        }
      }
    }).catch(() => {});
  }

  updateUserHeaderUI();
  closeModal('authModal');

  // Đồng bộ Giỏ hàng, Wishlist & Địa chỉ đa thiết bị từ Cloud PostgreSQL (Laptop ↔ Điện thoại)
  const uKey = cleanUser.userId || cleanUser.id || cleanUser.email;
  const guestPreLoginCart = Array.isArray(cart) ? cart.slice() : [];
  const guestPreLoginWish = Array.isArray(wishlist) ? wishlist.slice() : [];
  let localSavedCart = [];
  let localSavedWish = [];
  if (uKey) {
    try {
      const savedUserCart = localStorage.getItem('minigt_cart_user_' + uKey);
      if (savedUserCart) {
        const parsed = JSON.parse(savedUserCart);
        if (Array.isArray(parsed)) localSavedCart = parsed;
      }
    } catch (_) {}
    try {
      const savedUserWishlist = localStorage.getItem('minigt_wishlist_user_' + uKey);
      if (savedUserWishlist) {
        const parsedW = JSON.parse(savedUserWishlist);
        if (Array.isArray(parsedW)) localSavedWish = parsedW;
      }
    } catch (_) {}
  }

  const hasCloudArrays = Array.isArray(cleanUser.cartData) || Array.isArray(cleanUser.wishlistData);

  if (hasCloudArrays) {
    // Cloud DB là nguồn chuẩn duy nhất (kể cả khi cartData === [] sau khi thiết bị khác đã đặt hàng hoặc xóa giỏ).
    applyCloudAccountState(cleanUser);
    if (guestPreLoginCart.length > 0 || guestPreLoginWish.length > 0) {
      cart = mergeLocalAndCloudCartsClient(cart, guestPreLoginCart);
      wishlist = Array.from(new Set([...(wishlist || []), ...guestPreLoginWish]));
      saveCart(true);
      try {
        localStorage.setItem('minigt_wishlist', JSON.stringify(wishlist));
        if (uKey) localStorage.setItem('minigt_wishlist_user_' + uKey, JSON.stringify(wishlist));
      } catch (_) {}
      pushAccountStateToCloudNow({ merge: true });
    }
  } else {
    cart = guestPreLoginCart.length > 0 ? guestPreLoginCart : localSavedCart;
    wishlist = guestPreLoginWish.length > 0 ? guestPreLoginWish : localSavedWish;
    try {
      localStorage.setItem('minigt_cart', JSON.stringify(cart));
      localStorage.setItem('minigt_wishlist', JSON.stringify(wishlist));
    } catch (_) {}
    if (cart.length > 0 || wishlist.length > 0) {
      pushAccountStateToCloudNow({ merge: true });
    } else {
      pullAccountStateFromCloud(true);
    }
  }

  updateCartBadge();
  renderCartDrawer();
  updateWishlistBadge();
  syncWishlistHeartsInDom();
  if (typeof renderWishlistModal === 'function') renderWishlistModal();

  // Đồng bộ phiên AI Chatbox riêng biệt theo tài khoản người dùng vừa đăng nhập
  if (typeof syncChatSessionOnAuthChange === 'function') {
    syncChatSessionOnAuthChange();
  }

  // Nếu trước đó khách bấm "+Box / +Card" (từ Chat AI hoặc thẻ xe) khi chưa đăng nhập -> tự động thêm vào giỏ ngay sau khi đăng nhập thành công!
  let fulfilledPendingFromChat = false;
  if (pendingPostLoginCartAction) {
    const pending = pendingPostLoginCartAction;
    pendingPostLoginCartAction = null;
    const addedAfterLogin = addToCart(pending.productId, pending.quantity || 1, pending.packType || null);
    if (addedAfterLogin) {
      fulfilledPendingFromChat = Boolean(pending.fromChat);
      if (pending.fromChat) {
        const box = document.getElementById('aiChatMessages');
        if (box) {
          box.querySelectorAll('.ai-chat-auth-hint').forEach(el => el.remove());
          const notif = document.createElement('div');
          notif.className = 'ai-chat-action-confirmed';
          notif.innerHTML = `<i class="fa-solid fa-circle-check"></i> Đăng nhập thành công! Đã tự động thêm bản <strong>${pending.packType === 'card' ? 'Vỉ (Card)' : 'Hộp (Box)'}</strong> vào giỏ hàng cho anh/chị ạ.`;
          box.appendChild(notif);
          if (typeof scrollChatToBottom === 'function') scrollChatToBottom();
        }
      } else if (pending.openDrawer) {
        setTimeout(() => openCartDrawer(), 280);
      }
    }
  }

  // Thông báo đăng nhập thông minh & duy nhất (Tránh spam nhiều thông báo chồng chéo)
  const isEn = typeof currentSiteLang !== 'undefined' && currentSiteLang === 'en';
  const justRegistered = Boolean(options && options.justRegistered);
  // Thông tin giao hàng bắt buộc: Số điện thoại & Địa chỉ giao hàng SPX
  const hasShippingInfo = Boolean(cleanUser.phone && cleanUser.address) && !cleanUser.isProfileIncomplete;

  if (!hasShippingInfo) {
    const missing = [];
    if (!cleanUser.phone) missing.push(isEn ? 'Phone number' : 'Số điện thoại');
    if (!cleanUser.address) missing.push(isEn ? 'Shipping address' : 'Địa chỉ nhận hàng SPX');

    if (justRegistered) {
      showToast(
        isEn
          ? 'Account created (+100 welcome pts)! Please add your SPX Express delivery address so future checkouts auto-fill.'
          : 'Đăng ký thành công (+100 điểm chào mừng)! Vui lòng hoàn tất địa chỉ nhận hàng SPX để tự động điền khi đặt mua xe.',
        'info',
        isEn ? 'WELCOME COLLECTOR' : 'HOÀN TẤT ĐỊA CHỈ'
      );
    } else {
      showToast(
        isEn
          ? `Welcome, ${cleanUser.fullName || cleanUser.email}! Please update your ${missing.join(' & ')} to receive orders via SPX Express.`
          : `Xin chào, ${cleanUser.fullName || cleanUser.email}! Vui lòng bổ sung ${missing.join(' & ')} để SPX Express giao hàng tận nơi.`,
        'info',
        isEn ? 'COMPLETE PROFILE' : 'BỔ SUNG THÔNG TIN'
      );
    }

    // Tự động mở ngay form Hồ sơ hội viên & Địa chỉ để khách hàng bổ sung địa chỉ giao nhận
    setTimeout(() => {
      openUserProfileModal({
        promptReason: 'missing_address',
        justRegistered
      });
    }, 180);
  } else {
    // Tài khoản đã có đầy đủ thông tin giao hàng
    showToast(
      isEn
        ? `Welcome back, ${cleanUser.fullName || cleanUser.email}!`
        : `Xin chào, ${cleanUser.fullName || cleanUser.email}! Đăng nhập thành công.`,
      'success'
    );
  }
}

function getAiMascotSvg(mood = 'primary') {
  const m = String(mood || 'primary').toLowerCase();
  const moodKey = (m === 'logout' || m === 'sad')
    ? 'sad'
    : (['danger', 'warning', 'success', 'primary'].includes(m) ? m : 'primary');

  const variants = {
    sad: {
      forehead: '#fee2e2',
      core: '#e10600',
      antenna: `
        <g transform="rotate(-10 36 14)">
          <line x1="36" y1="15" x2="36" y2="8" stroke="#e10600" stroke-width="2.6" stroke-linecap="round"/>
          <path d="M36 10.5C36 10.5 32 7.5 32 5.2C32 3.8 33.2 3 34.4 3C35.3 3 35.8 3.6 36 4.2C36.2 3.6 36.7 3 37.6 3C38.8 3 40 3.8 40 5.2C40 7.5 36 10.5 36 10.5Z" fill="#f43f5e"/>
        </g>`,
      arms: `
        <path d="M11 45C7 42.5 5.5 38 8 35.5" stroke="#e10600" stroke-width="3" stroke-linecap="round"/>
        <path d="M61 44C64 46.5 66 49 63 51" stroke="#cbd5e1" stroke-width="2.8" stroke-linecap="round"/>`,
      face: `
        <path d="M22.5 28.5L30.5 26.5" stroke="#94a3b8" stroke-width="2" stroke-linecap="round"/>
        <path d="M49.5 28.5L41.5 26.5" stroke="#94a3b8" stroke-width="2" stroke-linecap="round"/>
        <ellipse cx="27" cy="33.5" rx="4.6" ry="5.2" fill="#38bdf8"/>
        <circle cx="28.6" cy="31.8" r="1.8" fill="#ffffff"/>
        <ellipse cx="45" cy="33.5" rx="4.6" ry="5.2" fill="#38bdf8"/>
        <circle cx="46.6" cy="31.8" r="1.8" fill="#ffffff"/>
        <path d="M49.5 36.5C50.7 38.4 51.2 39.8 49.5 41.2C47.8 41.2 47.4 39.5 49.5 36.5Z" fill="#7dd3fc"/>
        <ellipse cx="20.5" cy="39" rx="3.2" ry="1.8" fill="#fb7185" opacity="0.72"/>
        <ellipse cx="51.5" cy="39" rx="3.2" ry="1.8" fill="#fb7185" opacity="0.72"/>
        <path d="M32.2 40.4C34 38 38 38 39.8 40.4" stroke="#38bdf8" stroke-width="2.2" stroke-linecap="round"/>`
    },
    danger: {
      forehead: '#fee2e2',
      core: '#dc2626',
      antenna: `
        <line x1="36" y1="15" x2="36" y2="9" stroke="#dc2626" stroke-width="2.6" stroke-linecap="round"/>
        <circle cx="36" cy="6.2" r="3.2" fill="#ef4444"/>
        <circle cx="35" cy="5.2" r="1" fill="#ffffff"/>
        <line x1="27.5" y1="7.8" x2="25" y2="5.8" stroke="#fca5a5" stroke-width="1.8" stroke-linecap="round"/>
        <line x1="44.5" y1="7.8" x2="47" y2="5.8" stroke="#fca5a5" stroke-width="1.8" stroke-linecap="round"/>`,
      arms: `
        <path d="M11 43C6.5 40 5.5 34.5 8.5 31.5" stroke="#dc2626" stroke-width="3" stroke-linecap="round"/>
        <path d="M61 43C65.5 40 66.5 34.5 63.5 31.5" stroke="#dc2626" stroke-width="3" stroke-linecap="round"/>`,
      face: `
        <path d="M22.5 26L30.5 28.2" stroke="#fca5a5" stroke-width="2.1" stroke-linecap="round"/>
        <path d="M49.5 26L41.5 28.2" stroke="#fca5a5" stroke-width="2.1" stroke-linecap="round"/>
        <ellipse cx="27" cy="33.8" rx="4.7" ry="5.3" fill="#fb7185"/>
        <circle cx="28.6" cy="32" r="1.8" fill="#ffffff"/>
        <ellipse cx="45" cy="33.8" rx="4.7" ry="5.3" fill="#fb7185"/>
        <circle cx="46.6" cy="32" r="1.8" fill="#ffffff"/>
        <path d="M50.6 27.6C51.8 29.4 52.1 30.8 50.6 32C49.1 32 48.8 30.4 50.6 27.6Z" fill="#7dd3fc"/>
        <ellipse cx="36" cy="40.6" rx="2.6" ry="2.1" stroke="#fb7185" stroke-width="2.1"/>`
    },
    warning: {
      forehead: '#fef3c7',
      core: '#d97706',
      antenna: `
        <line x1="36" y1="15" x2="36" y2="9" stroke="#d97706" stroke-width="2.6" stroke-linecap="round"/>
        <circle cx="36" cy="6.2" r="3.2" fill="#f59e0b"/>
        <circle cx="35" cy="5.2" r="1" fill="#fef3c7"/>`,
      arms: `
        <path d="M11 44C7.5 46 6.5 49 9 51" stroke="#cbd5e1" stroke-width="2.8" stroke-linecap="round"/>
        <path d="M61 45C65.5 43.5 65.5 39 62 37.5" stroke="#d97706" stroke-width="3" stroke-linecap="round"/>`,
      face: `
        <path d="M22.5 27.5L30 27.5" stroke="#fde68a" stroke-width="2" stroke-linecap="round"/>
        <path d="M42 26.2C44.5 24.8 47.5 25 49.5 26.8" stroke="#fde68a" stroke-width="2" stroke-linecap="round"/>
        <ellipse cx="27" cy="33.5" rx="4.5" ry="5" fill="#fbbf24"/>
        <circle cx="28.5" cy="31.8" r="1.7" fill="#ffffff"/>
        <ellipse cx="45" cy="33.5" rx="4.5" ry="5" fill="#fbbf24"/>
        <circle cx="46.5" cy="31.8" r="1.7" fill="#ffffff"/>
        <ellipse cx="20.5" cy="38.8" rx="3" ry="1.6" fill="#fb7185" opacity="0.45"/>
        <ellipse cx="51.5" cy="38.8" rx="3" ry="1.6" fill="#fb7185" opacity="0.45"/>
        <path d="M32.5 40.2C34.2 39.2 37.8 39.2 39.5 40.2" stroke="#fbbf24" stroke-width="2.2" stroke-linecap="round"/>`
    },
    success: {
      forehead: '#d1fae5',
      core: '#059669',
      antenna: `
        <line x1="36" y1="15" x2="36" y2="9.5" stroke="#059669" stroke-width="2.6" stroke-linecap="round"/>
        <path d="M36 2.5L37.4 5.4L40.5 5.8L38.2 8L38.8 11L36 9.5L33.2 11L33.8 8L31.5 5.8L34.6 5.4Z" fill="#fbbf24"/>
        <circle cx="24" cy="7" r="1.5" fill="#34d399"/>
        <circle cx="48" cy="7" r="1.5" fill="#fbbf24"/>`,
      arms: `
        <path d="M11 43C6 39.5 5.5 34 8.5 31" stroke="#059669" stroke-width="3" stroke-linecap="round"/>
        <path d="M61 43C66 39.5 66.5 34 63.5 31" stroke="#059669" stroke-width="3" stroke-linecap="round"/>`,
      face: `
        <path d="M23 27.5C25.2 26 28.5 26 30.5 27.5" stroke="#a7f3d0" stroke-width="2" stroke-linecap="round"/>
        <path d="M41.5 27.5C43.5 26 46.8 26 49 27.5" stroke="#a7f3d0" stroke-width="2" stroke-linecap="round"/>
        <path d="M22.8 34.4C24.4 30.8 29.4 30.8 31 34.4" stroke="#34d399" stroke-width="2.8" stroke-linecap="round"/>
        <path d="M41 34.4C42.6 30.8 47.6 30.8 49.2 34.4" stroke="#34d399" stroke-width="2.8" stroke-linecap="round"/>
        <ellipse cx="20.5" cy="38.5" rx="3.3" ry="1.9" fill="#fb7185" opacity="0.82"/>
        <ellipse cx="51.5" cy="38.5" rx="3.3" ry="1.9" fill="#fb7185" opacity="0.82"/>
        <path d="M31.5 38.4C33.5 42.2 38.5 42.2 40.5 38.4" stroke="#34d399" stroke-width="2.4" stroke-linecap="round"/>`
    },
    primary: {
      forehead: '#dbeafe',
      core: '#e10600',
      antenna: `
        <line x1="36" y1="15" x2="36" y2="9" stroke="#2563eb" stroke-width="2.6" stroke-linecap="round"/>
        <circle cx="36" cy="6.5" r="3" fill="#38bdf8"/>
        <circle cx="36" cy="6.5" r="1.1" fill="#ffffff"/>
        <path d="M31.5 4.2C34 2.3 38 2.3 40.5 4.2" stroke="#93c5fd" stroke-width="1.6" stroke-linecap="round"/>`,
      arms: `
        <path d="M11 45C7.5 46.5 6.5 49 9 51" stroke="#cbd5e1" stroke-width="2.8" stroke-linecap="round"/>
        <path d="M61 45C65 42.5 66.5 38 64 35.5" stroke="#2563eb" stroke-width="3" stroke-linecap="round"/>`,
      face: `
        <path d="M22.5 27.2C25 25.8 28 25.8 30 27.2" stroke="#93c5fd" stroke-width="2" stroke-linecap="round"/>
        <path d="M42 27.2C44 25.8 47 25.8 49.5 27.2" stroke="#93c5fd" stroke-width="2" stroke-linecap="round"/>
        <ellipse cx="27" cy="33.5" rx="4.6" ry="5.1" fill="#38bdf8"/>
        <circle cx="28.6" cy="31.8" r="1.8" fill="#ffffff"/>
        <ellipse cx="45" cy="33.5" rx="4.6" ry="5.1" fill="#38bdf8"/>
        <circle cx="46.6" cy="31.8" r="1.8" fill="#ffffff"/>
        <ellipse cx="20.5" cy="38.8" rx="3.1" ry="1.7" fill="#fb7185" opacity="0.72"/>
        <ellipse cx="51.5" cy="38.8" rx="3.1" ry="1.7" fill="#fb7185" opacity="0.72"/>
        <path d="M32 39C34 41.6 38 41.6 40 39" stroke="#38bdf8" stroke-width="2.3" stroke-linecap="round"/>`
    }
  };

  const v = variants[moodKey];
  return `
    <svg class="ai-mascot-svg ${moodKey}-mascot-svg" viewBox="0 0 72 72" width="64" height="64" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      ${v.antenna}
      <rect x="6" y="25" width="7" height="16" rx="3.5" fill="#e10600"/>
      <rect x="59" y="25" width="7" height="16" rx="3.5" fill="#e10600"/>
      ${v.arms}
      <rect x="11" y="14" width="50" height="38" rx="18" fill="#ffffff" stroke="#e2e8f0" stroke-width="2.2"/>
      <rect x="29" y="17" width="14" height="3.2" rx="1.6" fill="${v.forehead}"/>
      <rect x="16" y="22" width="40" height="25" rx="12" fill="#0f172a"/>
      ${v.face}
      <path d="M24 53C24 50.5 29 49 36 49C43 49 48 50.5 48 53V58C48 60 46 61 43 61H29C26 61 24 60 24 58V53Z" fill="#ffffff" stroke="#e2e8f0" stroke-width="2"/>
      <circle cx="36" cy="55" r="2.8" fill="${v.core}"/>
    </svg>
  `;
}

function getSadAiMascotSvg() {
  return getAiMascotSvg('logout');
}

async function logout(skipConfirm = false) {
  if (!skipConfirm && currentUser) {
    const isEn = typeof currentSiteLang !== 'undefined' && currentSiteLang === 'en';
    const { confirmed } = await showStoreConfirm({
      title: isEn ? 'Are you sure you want to sign out?' : 'Bạn chắc chắn muốn đăng xuất?',
      message: isEn ? 'See you again next time!' : 'Hẹn gặp bạn lại lần sau!',
      type: 'logout',
      mood: 'logout',
      iconHtml: getSadAiMascotSvg(),
      extraHtml: '',
      cardClass: 'is-logout',
      focusCancel: true,
      confirmText: isEn ? 'Sign Out' : 'Đăng xuất',
      cancelText: isEn ? 'Stay' : 'Ở lại'
    });
    if (!confirmed) return;
  }

  // 1. Đẩy ngay thay đổi giỏ hàng/yêu thích chưa kịp debounce lên Cloud trước khi thoát để thiết bị khác nhận đủ 100%
  if (cloudStateSyncTimer && currentToken) {
    pushAccountStateToCloudNow({ merge: false, tokenOverride: currentToken, keepalive: true });
  }
  if (currentUser) {
    const uKey = currentUser.userId || currentUser.id || currentUser.email;
    if (uKey) {
      try {
        localStorage.setItem('minigt_cart_user_' + uKey, JSON.stringify(cart || []));
        localStorage.setItem('minigt_wishlist_user_' + uKey, JSON.stringify(wishlist || []));
      } catch (_) {}
    }
  }

  // 2. Xóa session auth và phân lập dữ liệu người dùng
  api.clearAuthSession();
  currentUser = null;
  currentToken = null;

  // 3. Reset sạch cache đơn hàng, voucher & số điện thoại phiên cũ để không rò rỉ sang tài khoản khác
  myOrdersCache = [];
  customerOrderStateSnapshot = {};
  _customerOrdersLiveHydratedUserKey = null;
  if (window._expandedCustomerOrderCodes) window._expandedCustomerOrderCodes.clear();
  customerNotificationsState = {
    unreadCount: 0,
    unreadOrderIds: [],
    unreadByOrderCode: {},
    notifications: [],
    lastFetchedAt: 0
  };
  lastLocalCartEditAt = 0;
  lastCloudStateUpdatedAt = 0;
  activeStep4OrderCode = null;
  checkoutAppliedVoucher = null;
  window._lastMyOrdersRenderSnapshot = '';
  if (window._openCustomerQrPanels && typeof window._openCustomerQrPanels.clear === 'function') {
    window._openCustomerQrPanels.clear();
  }
  try {
    localStorage.removeItem('minigt_customer_phone');
    localStorage.removeItem('minigt_customer_name');
    localStorage.removeItem('minigt_last_phone');
    localStorage.removeItem('minigt_my_order_codes');
    localStorage.removeItem('minigt_my_order_codes_guest');
    localStorage.removeItem('minigt_ephemeral_session');
    sessionStorage.removeItem('minigt_session_active');
    sessionStorage.removeItem('minigt_checkout_info');
    sessionStorage.removeItem('minigt_checkout_step');
  } catch (_) {}
  const loginPwdInput = document.getElementById('loginPassword');
  if (loginPwdInput) { loginPwdInput.value = ''; loginPwdInput.type = 'password'; }

  // Đóng và xóa nội dung modal đơn hàng nếu đang mở
  const myOrdersModal = document.getElementById('myOrdersModal');
  if (myOrdersModal) myOrdersModal.classList.remove('active');
  const myOrdersContent = document.getElementById('myOrdersModalContent');
  if (myOrdersContent) myOrdersContent.innerHTML = '';
  const trackingModal = document.getElementById('trackingModal');
  if (trackingModal) trackingModal.classList.remove('active');

  // 4. Reset giỏ hàng và danh sách yêu thích của phiên khách về rỗng
  cart = [];
  wishlist = [];
  try {
    localStorage.removeItem('minigt_cart');
    localStorage.setItem('minigt_wishlist', '[]');
  } catch (_) {}
  updateCartBadge();
  updateWishlistBadge();
  syncWishlistHeartsInDom();
  closeCartDrawer();
  renderCartDrawer();
  if (typeof renderWishlistModal === 'function') renderWishlistModal();

  // 5. Reset form thông tin thanh toán
  const checkoutName = document.getElementById('checkoutName');
  const checkoutEmail = document.getElementById('checkoutEmail');
  const checkoutPhone = document.getElementById('checkoutPhone');
  const checkoutAddress = document.getElementById('checkoutAddress');
  const checkoutNote = document.getElementById('checkoutNote');
  if (checkoutName) checkoutName.value = '';
  if (checkoutEmail) checkoutEmail.value = '';
  if (checkoutPhone) checkoutPhone.value = '';
  if (checkoutAddress) checkoutAddress.value = '';
  if (checkoutNote) checkoutNote.value = '';
  checkoutStep2ConfirmedSnapshot = null;
  if (checkoutVnAddressSelector) {
    checkoutVnAddressSelector.setValue({ address_type: 'new', street_detail: '' });
  }

  // 6. Cập nhật giao diện header & phân lập lại phiên AI Chatbox của khách vãng lai
  pendingPostLoginCartAction = null;
  updateUserHeaderUI();
  if (typeof syncChatSessionOnAuthChange === 'function') {
    syncChatSessionOnAuthChange();
  }

  const isEn = typeof currentSiteLang !== 'undefined' && currentSiteLang === 'en';
  showToast(isEn ? 'Signed out successfully!' : 'Đã đăng xuất tài khoản!', 'info');
}

function formatRelativeNotifTime(isoStr) {
  if (!isoStr) return '';
  const ts = new Date(isoStr).getTime();
  if (!Number.isFinite(ts) || ts <= 0) return '';
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  const isEn = typeof currentSiteLang !== 'undefined' && currentSiteLang === 'en';
  if (diffSec < 60) return isEn ? 'Just now' : 'Vừa xong';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return isEn ? `${diffMin}m ago` : `${diffMin} phút trước`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return isEn ? `${diffHr}h ago` : `${diffHr} giờ trước`;
  return new Date(ts).toLocaleDateString('vi-VN');
}

function syncCustomerUnreadCountsOntoOrdersCache() {
  if (!Array.isArray(myOrdersCache) || myOrdersCache.length === 0) return;
  const byCode = customerNotificationsState.unreadByOrderCode || {};
  const unreadIds = new Set((customerNotificationsState.unreadOrderIds || []).map(Number));
  myOrdersCache.forEach(o => {
    const code = String(o.OrderCode || o.orderCode || o.code || '').toUpperCase();
    const oid = Number(o.OrderId || o.orderId || o.id || 0);
    let cnt = Number(byCode[code] ?? 0);
    if (cnt === 0 && oid > 0 && unreadIds.has(oid) && Array.isArray(customerNotificationsState.notifications)) {
      cnt = customerNotificationsState.notifications.filter(n => !n.isRead && Number(n.orderId) === oid).length;
    }
    o.unreadNotificationCount = cnt;
    o.hasUnreadUpdate = cnt > 0;
  });
}

async function fetchCustomerNotificationsFromDb() {
  if (!isCustomerAuthenticated() || !api || !api.notifications) {
    customerNotificationsState = {
      unreadCount: 0,
      unreadOrderIds: [],
      unreadByOrderCode: {},
      notifications: [],
      lastFetchedAt: Date.now()
    };
    return null;
  }
  try {
    const res = await api.notifications.getCustomer({ limit: 30 });
    if (res && res.success && res.data) {
      const d = res.data;
      const prevSig = `${customerNotificationsState.unreadCount}:${(customerNotificationsState.notifications || []).slice(0, 5).map(n => `${n.id}:${n.isRead}`).join(',')}`;
      customerNotificationsState = {
        unreadCount: Number(d.unreadCount || 0),
        unreadOrderIds: Array.isArray(d.unreadOrderIds) ? d.unreadOrderIds : [],
        unreadByOrderCode: (d.unreadByOrderCode && typeof d.unreadByOrderCode === 'object') ? d.unreadByOrderCode : {},
        notifications: Array.isArray(d.notifications) ? d.notifications : [],
        lastFetchedAt: Date.now()
      };
      syncCustomerUnreadCountsOntoOrdersCache();
      const nextSig = `${customerNotificationsState.unreadCount}:${customerNotificationsState.notifications.slice(0, 5).map(n => `${n.id}:${n.isRead}`).join(',')}`;
      if (prevSig !== nextSig) {
        updateUserHeaderUI();
        if (document.getElementById('myOrdersModal')?.classList.contains('active')) {
          const container = document.getElementById('myOrdersModalContent');
          if (container) {
            const newOrderSnap = typeof computeOrdersRenderSnapshot === 'function' ? computeOrdersRenderSnapshot(myOrdersCache) : '';
            if (newOrderSnap && newOrderSnap !== window._lastMyOrdersRenderSnapshot) {
              window._lastMyOrdersRenderSnapshot = newOrderSnap;
              renderMyOrdersCenterUI(container);
            } else if (typeof syncMyOrdersMarkAllReadButton === 'function') {
              syncMyOrdersMarkAllReadButton();
            }
          }
        }
      }
      return d;
    }
  } catch (_) {}
  return null;
}

async function markCustomerOrderNotificationsRead(orderId, orderCode) {
  if (!isCustomerAuthenticated() || !api || !api.notifications) return;
  const cleanCode = String(orderCode || '').trim().toUpperCase();
  const oid = Number(orderId || 0);
  if (!oid && !cleanCode) return;

  // Optimistic local UI clear for snappy UX
  let changed = false;
  (customerNotificationsState.notifications || []).forEach(n => {
    const matchId = oid > 0 && Number(n.orderId) === oid;
    const matchCode = cleanCode && String(n.orderCode || '').toUpperCase() === cleanCode;
    if ((matchId || matchCode) && !n.isRead) {
      n.isRead = true;
      changed = true;
    }
  });
  if (cleanCode && customerNotificationsState.unreadByOrderCode) {
    delete customerNotificationsState.unreadByOrderCode[cleanCode];
  }
  customerNotificationsState.unreadCount = (customerNotificationsState.notifications || []).filter(n => !n.isRead).length;
  (myOrdersCache || []).forEach(o => {
    const c = String(o.OrderCode || o.orderCode || o.code || '').toUpperCase();
    const id = Number(o.OrderId || o.orderId || o.id || 0);
    if ((oid > 0 && id === oid) || (cleanCode && c === cleanCode)) {
      if (Number(o.unreadNotificationCount || 0) > 0) changed = true;
      o.unreadNotificationCount = 0;
      o.hasUnreadUpdate = false;
    }
  });
  if (changed) {
    updateUserHeaderUI();
    const cardEl = cleanCode ? document.getElementById(`custOrderCard_${cleanCode}`) : null;
    if (cardEl) {
      cardEl.classList.remove('has-unread-notif');
      cardEl.querySelectorAll('.order-unread-pill, .order-mark-read-mini-btn').forEach(el => el.remove());
    }
    if (typeof syncMyOrdersMarkAllReadButton === 'function') syncMyOrdersMarkAllReadButton();
  }

  try {
    const res = await api.notifications.markCustomerRead({
      orderId: oid > 0 ? oid : undefined,
      orderCode: cleanCode || undefined
    });
    if (res && res.success && res.data) {
      customerNotificationsState.unreadCount = Number(res.data.unreadCount || 0);
      if (res.data.unreadByOrderCode) {
        customerNotificationsState.unreadByOrderCode = res.data.unreadByOrderCode;
      }
      syncCustomerUnreadCountsOntoOrdersCache();
      updateUserHeaderUI();
      if (typeof syncMyOrdersMarkAllReadButton === 'function') syncMyOrdersMarkAllReadButton();
    }
  } catch (_) {}
}
window.markCustomerOrderNotificationsRead = markCustomerOrderNotificationsRead;

async function markAllCustomerNotificationsRead() {
  if (!isCustomerAuthenticated() || !api || !api.notifications) return;
  (customerNotificationsState.notifications || []).forEach(n => { n.isRead = true; });
  customerNotificationsState.unreadCount = 0;
  customerNotificationsState.unreadOrderIds = [];
  customerNotificationsState.unreadByOrderCode = {};
  (myOrdersCache || []).forEach(o => {
    o.unreadNotificationCount = 0;
    o.hasUnreadUpdate = false;
  });
  updateUserHeaderUI();
  if (document.getElementById('myOrdersModal')?.classList.contains('active')) {
    const container = document.getElementById('myOrdersModalContent');
    if (container) {
      window._lastMyOrdersRenderSnapshot = typeof computeOrdersRenderSnapshot === 'function' ? computeOrdersRenderSnapshot(myOrdersCache) : '';
      renderMyOrdersCenterUI(container);
    }
  }

  try {
    const res = await api.notifications.markCustomerRead({ all: true });
    if (res && res.success && res.data) {
      customerNotificationsState.unreadCount = Number(res.data.unreadCount || 0);
      customerNotificationsState.unreadByOrderCode = res.data.unreadByOrderCode || {};
      updateUserHeaderUI();
    }
    const isEn = typeof currentSiteLang !== 'undefined' && currentSiteLang === 'en';
    showToast(isEn ? 'All notifications marked as read' : 'Đã đánh dấu tất cả thông báo đã đọc', 'success');
  } catch (_) {}
}
window.markAllCustomerNotificationsRead = markAllCustomerNotificationsRead;

async function dismissCustomerNotification(notificationId, orderId, orderCode, openOrdersModal = false) {
  const nid = Number(notificationId || 0);
  const oid = Number(orderId || 0);
  const cleanCode = String(orderCode || '').trim().toUpperCase();

  if (openOrdersModal) {
    const menu = document.getElementById('userDropdownMenu');
    if (menu) menu.classList.remove('active');
    isUserNotifPanelOpen = false;
  }

  if (isCustomerAuthenticated() && api && api.notifications) {
    (customerNotificationsState.notifications || []).forEach(n => {
      if ((nid > 0 && Number(n.id) === nid) || (!nid && cleanCode && String(n.orderCode || '').toUpperCase() === cleanCode)) {
        n.isRead = true;
      }
    });
    const remainingUnreadForCode = (customerNotificationsState.notifications || []).filter(
      n => !n.isRead && cleanCode && String(n.orderCode || '').toUpperCase() === cleanCode
    ).length;
    if (cleanCode && customerNotificationsState.unreadByOrderCode) {
      if (remainingUnreadForCode > 0) customerNotificationsState.unreadByOrderCode[cleanCode] = remainingUnreadForCode;
      else delete customerNotificationsState.unreadByOrderCode[cleanCode];
    }
    customerNotificationsState.unreadCount = (customerNotificationsState.notifications || []).filter(n => !n.isRead).length;
    syncCustomerUnreadCountsOntoOrdersCache();
    updateUserHeaderUI();

    api.notifications.markCustomerRead({
      notificationIds: nid > 0 ? [nid] : undefined,
      orderId: oid > 0 ? oid : undefined,
      orderCode: cleanCode || undefined
    }).then(res => {
      if (res && res.success && res.data) {
        customerNotificationsState.unreadCount = Number(res.data.unreadCount || 0);
        customerNotificationsState.unreadByOrderCode = res.data.unreadByOrderCode || {};
        syncCustomerUnreadCountsOntoOrdersCache();
        updateUserHeaderUI();
      }
    }).catch(() => {});
  }

  if (openOrdersModal && typeof openMyOrdersModal === 'function') {
    if (cleanCode) {
      window._expandedCustomerOrderCodes = window._expandedCustomerOrderCodes || new Set();
      window._expandedCustomerOrderCodes.add(cleanCode);
    }
    openMyOrdersModal();
    if (cleanCode) {
      setTimeout(() => {
        const target = document.getElementById(`custOrderCard_${cleanCode}`);
        if (target) {
          target.scrollIntoView({ behavior: 'smooth', block: 'center' });
          target.style.outline = '2.5px solid #e10600';
          target.style.boxShadow = '0 0 24px rgba(225, 6, 0, 0.28)';
          setTimeout(() => {
            target.style.outline = '';
            target.style.boxShadow = '';
          }, 2600);
        }
      }, 420);
    }
  }
}
window.dismissCustomerNotification = dismissCustomerNotification;

async function handleCustomerNotificationClick(notificationId, orderId, orderCode) {
  return dismissCustomerNotification(notificationId, orderId, orderCode, true);
}
window.handleCustomerNotificationClick = handleCustomerNotificationClick;

let isUserNotifPanelOpen = false;
let isMobileNotifPanelOpen = false;

function toggleUserOrderNotifPanel(e) {
  if (e) e.stopPropagation();
  isUserNotifPanelOpen = !isUserNotifPanelOpen;
  const panel = document.getElementById('userNotifCollapsePanel');
  const btn = document.getElementById('btnToggleUserOrderNotifs');
  if (panel) panel.classList.toggle('is-open', isUserNotifPanelOpen);
  if (btn) {
    btn.classList.toggle('is-open', isUserNotifPanelOpen);
    btn.setAttribute('aria-expanded', isUserNotifPanelOpen ? 'true' : 'false');
  }
}
window.toggleUserOrderNotifPanel = toggleUserOrderNotifPanel;

function toggleMobileOrderNotifPanel(e) {
  if (e) e.stopPropagation();
  isMobileNotifPanelOpen = !isMobileNotifPanelOpen;
  const panel = document.getElementById('mobileNotifCollapsePanel');
  const btn = document.getElementById('btnToggleMobileOrderNotifs');
  if (panel) panel.classList.toggle('is-open', isMobileNotifPanelOpen);
  if (btn) {
    btn.classList.toggle('is-open', isMobileNotifPanelOpen);
    btn.setAttribute('aria-expanded', isMobileNotifPanelOpen ? 'true' : 'false');
  }
}
window.toggleMobileOrderNotifPanel = toggleMobileOrderNotifPanel;

function updateUserHeaderUI() {
  const container = document.getElementById('userProfileArea');
  const isEn = typeof currentSiteLang !== 'undefined' && currentSiteLang === 'en';
  const drawerUserArea = document.getElementById('mobileDrawerUserArea');
  const mobBottomUserLabel = document.getElementById('mobBottomUserLabel');
  const mobBottomUserIcon = document.getElementById('mobBottomUserIcon');
  const wasDropdownOpen = Boolean(document.getElementById('userDropdownMenu')?.classList.contains('active'));

  if (currentUser) {
    if (!currentUser.avatarUrl || currentUser.avatarUrl.includes('DoQuocThinh_anhthe')) {
      currentUser.avatarUrl = DEFAULT_USER_AVATAR;
      try { localStorage.setItem('minigt_user', JSON.stringify(currentUser)); } catch (_) {}
    }
    const avatarSrc = currentUser.avatarUrl || DEFAULT_USER_AVATAR;
    const deliveredSpent = typeof getCustomerDeliveredSpent === 'function' ? getCustomerDeliveredSpent() : Number(currentUser.deliveredSpent || currentUser.totalSpent || 0);
    const vip = typeof getCustomerVipInfo === 'function'
      ? getCustomerVipInfo(deliveredSpent)
      : { level: 1, label: 'Hạng Đồng', labelEn: 'Bronze Tier', shortPerk: 'Tích điểm hội viên', shortPerkEn: 'Member points', color: '#9a3412', bg: '#fff7ed', border: '#fed7aa', icon: 'fa-shield' };
    const isAdminUser = currentUser.role === 'admin';
    const vipLabelText = isAdminUser
      ? (isEn ? 'Store Admin' : 'Quản trị viên')
      : (isEn ? (vip.labelEn || vip.label) : vip.label);
    const allNotifs = Array.isArray(customerNotificationsState?.notifications) ? customerNotificationsState.notifications : [];
    const unreadNotifs = allNotifs.filter(n => !n.isRead);
    const unreadCount = Math.max(Number(customerNotificationsState?.unreadCount || 0), unreadNotifs.length);
    const currentUserPts = Math.max(0, Number(currentUser?.loyalty_points ?? currentUser?.points ?? 0));
    const headerSig = JSON.stringify([
      1, currentUser.userId || currentUser.id || 0, currentUser.fullName || '', currentUser.email || '',
      avatarSrc, currentUser.role || '', vipLabelText, currentUserPts, unreadCount, isEn ? 1 : 0,
      wasDropdownOpen ? 1 : 0, isUserNotifPanelOpen ? 1 : 0, isMobileNotifPanelOpen ? 1 : 0,
      unreadNotifs.slice(0, 8).map(n => n.id || 0)
    ]);
    if (headerSig === window._lastUserHeaderRenderSig && container && container.children.length > 0) {
      return;
    }
    window._lastUserHeaderRenderSig = headerSig;
    const vipPerkText = isAdminUser
      ? (isEn ? 'Full system control' : 'Toàn quyền hệ thống')
      : (isEn ? (vip.shortPerkEn || vip.shortPerk) : (vip.shortPerk || ''));

    const shortName = currentUser.fullName ? currentUser.fullName.split(' ').slice(-1)[0] : (isEn ? 'Member' : 'Hội viên');
    const unreadNoticeText = isEn
      ? `You have ${unreadCount} new notifications`
      : `Bạn có ${unreadCount} thông báo mới`;

    const notifItemsHtml = unreadNotifs.length > 0
      ? unreadNotifs.slice(0, 8).map(n => {
          const title = isEn && n.titleEn ? n.titleEn : (n.title || 'Cập nhật đơn hàng');
          const msg = isEn && n.messageEn ? n.messageEn : (n.message || '');
          const timeLbl = formatRelativeNotifTime(n.createdAt);
          const nid = Number(n.id || 0);
          const oid = Number(n.orderId || 0);
          const oCode = escapeHtml(n.orderCode || '');
          return `
            <div class="user-notif-item is-unread" role="button" tabindex="0" onclick="event.stopPropagation(); dismissCustomerNotification(${nid}, ${oid}, '${oCode}', false)" title="${isEn ? 'Click to dismiss' : 'Nhấn để ẩn thông báo'}">
              <span class="user-notif-dot"></span>
              <div class="user-notif-content">
                <div class="user-notif-title">${escapeHtml(title)}</div>
                ${msg ? `<div class="user-notif-msg">${escapeHtml(msg)}</div>` : ''}
                <div class="user-notif-meta-row">
                  <span class="user-notif-time">${escapeHtml(timeLbl)}</span>
                  ${oCode ? `<button type="button" class="user-notif-view-link" onclick="event.stopPropagation(); dismissCustomerNotification(${nid}, ${oid}, '${oCode}', true)">${isEn ? 'View order' : 'Xem đơn'} ➔</button>` : ''}
                </div>
              </div>
            </div>
          `;
        }).join('')
      : `<div class="user-notif-empty">${isEn ? 'No unread order notifications' : 'Không có thông báo đơn hàng mới'}</div>`;

    const bellSvg = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"></path><path d="M13.73 21a2 2 0 0 1-3.46 0"></path></svg>';
    const chevronSvg = '<svg class="user-notif-chevron" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="6 9 12 15 18 9"></polyline></svg>';
    const profileSvg = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path><circle cx="12" cy="7" r="4"></circle></svg>';
    const ordersSvg = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"></path><polyline points="3.27 6.96 12 12.01 20.73 6.96"></polyline><line x1="12" y1="22.08" x2="12" y2="12"></line></svg>';
    const trackSvg = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg>';
    const logoutIconSvg = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"></path><polyline points="16 17 21 12 16 7"></polyline><line x1="21" y1="12" x2="9" y2="12"></line></svg>';

    const loyaltySvg = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon></svg>';

    if (container) {
      container.innerHTML = `
        <div style="display: flex; align-items: center; gap: 8px;">
          <div class="user-profile-btn" onclick="toggleUserDropdown(event)">
            <img class="user-avatar" src="${avatarSrc}" alt="${escapeHtml(currentUser.fullName)}" onerror="this.src='image/anh-clone.jpg'">
            ${unreadCount > 0 ? `<span class="user-notif-badge" id="userProfileNotifBadge" title="${escapeHtml(unreadNoticeText)}">${unreadCount > 99 ? '99+' : unreadCount}</span>` : ''}
            <div class="user-info-text" style="display:flex; flex-direction:column; align-items:flex-start; text-align:left; line-height:1.2;">
              <span class="user-header-name">${escapeHtml(currentUser.fullName || currentUser.email)}</span>
              ${unreadCount > 0
                ? `<span class="user-notif-inline-notice">${isEn ? `${unreadCount} new alerts` : `${unreadCount} thông báo mới`}</span>`
                : `<span class="user-dropdown-tier" style="background:${isAdminUser ? '#fee2e2' : vip.bg}; color:${isAdminUser ? '#dc2626' : vip.color}; border-color:${isAdminUser ? '#fca5a5' : vip.border};"><i class="fa-solid ${isAdminUser ? 'fa-shield-halved' : vip.icon}"></i> ${escapeHtml(vipLabelText)}</span>`
              }
            </div>
            <span class="user-caret" style="font-size:10px; color:#94a3b8; margin-left:4px;"><i class="fa-solid fa-chevron-down"></i></span>
            <div class="user-dropdown has-notifications ${wasDropdownOpen ? 'active' : ''}" id="userDropdownMenu" onclick="event.stopPropagation()">
              <div class="user-dropdown-header">
                <div class="user-dropdown-identity">
                  <img class="user-dropdown-avatar" src="${avatarSrc}" alt="${escapeHtml(currentUser.fullName)}" onerror="this.src='image/anh-clone.jpg'">
                  <div class="user-dropdown-id-meta">
                    <div class="user-dropdown-name">${escapeHtml(currentUser.fullName)}</div>
                    <div class="user-dropdown-email">${escapeHtml(currentUser.email)}</div>
                  </div>
                </div>
                <div class="user-dropdown-vip-row">
                  <span class="user-dropdown-vip-pill" style="background:${isAdminUser ? '#fee2e2' : vip.bg}; color:${isAdminUser ? '#dc2626' : vip.color}; border-color:${isAdminUser ? '#fca5a5' : vip.border};">
                    <i class="fa-solid ${isAdminUser ? 'fa-shield-halved' : vip.icon}"></i>
                    <span>${escapeHtml(vipLabelText)}</span>
                  </span>
                  <span class="user-dropdown-vip-perk">${escapeHtml(vipPerkText)}</span>
                </div>
              </div>

              <button type="button" id="btnToggleUserOrderNotifs" class="user-notif-toggle-btn ${unreadCount > 0 ? 'has-unread' : ''} ${isUserNotifPanelOpen ? 'is-open' : ''}" aria-expanded="${isUserNotifPanelOpen ? 'true' : 'false'}" onclick="toggleUserOrderNotifPanel(event)">
                <span class="user-notif-toggle-left">
                  ${bellSvg}
                  <span>${unreadCount > 0 ? escapeHtml(unreadNoticeText) : (isEn ? 'Order Notifications' : 'Thông báo đơn hàng')}</span>
                </span>
                <span class="user-notif-toggle-right">
                  ${unreadCount > 0 ? `<span class="user-notif-count-pill">${unreadCount > 99 ? '99+' : unreadCount}</span>` : ''}
                  ${chevronSvg}
                </span>
              </button>

              <div id="userNotifCollapsePanel" class="user-notif-panel ${isUserNotifPanelOpen ? 'is-open' : ''}">
                <div class="user-notif-section-head">
                  <span>${isEn ? 'Click notification to dismiss' : 'Nhấn vào thông báo để ẩn'}</span>
                  ${unreadCount > 0 ? `<button type="button" class="user-notif-mark-all" onclick="event.stopPropagation(); markAllCustomerNotificationsRead()">${isEn ? 'Dismiss all' : 'Ẩn tất cả'}</button>` : ''}
                </div>
                <div class="user-notif-list">${notifItemsHtml}</div>
              </div>

              <div class="user-dropdown-divider"></div>
              <div class="user-dropdown-menu-list">
                <div class="user-dropdown-item" onclick="document.getElementById('userDropdownMenu')?.classList.remove('active'); isUserNotifPanelOpen=false; openUserProfileModal()">${profileSvg} <span>${isEn ? 'Member Profile & VIP' : 'Hồ sơ hội viên & Địa chỉ'}</span></div>
                <div class="user-dropdown-item" onclick="document.getElementById('userDropdownMenu')?.classList.remove('active'); isUserNotifPanelOpen=false; openUserProfileModal({ activeTab: 'missions' })">${loyaltySvg} <span>${isEn ? 'Points & Rewards' : 'Điểm tích lũy & Đổi quà'}</span> <span class="user-dropdown-item-badge" style="background:#d97706;">${currentUserPts}đ</span></div>
                <div class="user-dropdown-item" onclick="document.getElementById('userDropdownMenu')?.classList.remove('active'); isUserNotifPanelOpen=false; openMyOrdersModal()">${ordersSvg} <span>${isEn ? 'My Orders (SPX)' : 'Đơn hàng của tôi (SPX)'}</span> ${unreadCount > 0 ? `<span class="user-dropdown-item-badge">${unreadCount}</span>` : ''}</div>
                <div class="user-dropdown-item" onclick="document.getElementById('userDropdownMenu')?.classList.remove('active'); isUserNotifPanelOpen=false; openTrackingModal()">${trackSvg} <span>${isEn ? 'Track Order' : 'Tra cứu đơn cọc'}</span></div>
                <div class="user-dropdown-divider"></div>
                <div class="user-dropdown-item is-danger" onclick="document.getElementById('userDropdownMenu')?.classList.remove('active'); isUserNotifPanelOpen=false; logout()">${logoutIconSvg} <span>${isEn ? 'Sign Out' : 'Đăng xuất tài khoản'}</span></div>
              </div>
            </div>
          </div>
        </div>
      `;
    }

    // Render khu vực tài khoản trong Mobile Drawer (Chuẩn cả Sáng & Tối, bảng thông báo mặc định ẩn)
    if (drawerUserArea) {
      drawerUserArea.innerHTML = `
        <div class="drawer-user-card">
          <div class="drawer-user-card-head">
            <img src="${avatarSrc}" alt="${escapeHtml(currentUser.fullName)}" onerror="this.src='image/anh-clone.jpg'" class="drawer-user-avatar">
            <div style="overflow:hidden; flex:1;">
              <div class="drawer-user-name">
                ${escapeHtml(currentUser.fullName || 'Hội viên MINI GT')}
              </div>
              <div class="drawer-user-email">
                ${escapeHtml(currentUser.email || '')}
              </div>
              <div class="drawer-user-vip-badge" style="color:${isAdminUser ? '#fca5a5' : vip.color}; background:${isAdminUser ? 'rgba(220,38,38,0.16)' : vip.bg}; border-color:${isAdminUser ? 'rgba(248,113,113,0.4)' : vip.border};">
                <i class="fa-solid ${isAdminUser ? 'fa-shield-halved' : vip.icon}"></i> ${escapeHtml(vipLabelText)}
              </div>
            </div>
          </div>

          <button type="button" id="btnToggleMobileOrderNotifs" class="user-notif-toggle-btn is-mobile ${unreadCount > 0 ? 'has-unread' : ''} ${isMobileNotifPanelOpen ? 'is-open' : ''}" aria-expanded="${isMobileNotifPanelOpen ? 'true' : 'false'}" onclick="toggleMobileOrderNotifPanel(event)">
            <span class="user-notif-toggle-left">
              ${bellSvg}
              <span>${unreadCount > 0 ? escapeHtml(unreadNoticeText) : (isEn ? 'Order Notifications' : 'Thông báo đơn hàng')}</span>
            </span>
            <span class="user-notif-toggle-right">
              ${unreadCount > 0 ? `<span class="user-notif-count-pill">${unreadCount > 99 ? '99+' : unreadCount}</span>` : ''}
              ${chevronSvg}
            </span>
          </button>

          <div id="mobileNotifCollapsePanel" class="user-notif-panel is-mobile ${isMobileNotifPanelOpen ? 'is-open' : ''}">
            <div class="user-notif-section-head">
              <span>${isEn ? 'Click notification to dismiss' : 'Nhấn vào thông báo để ẩn'}</span>
              ${unreadCount > 0 ? `<button type="button" class="user-notif-mark-all" onclick="event.stopPropagation(); markAllCustomerNotificationsRead()">${isEn ? 'Dismiss all' : 'Ẩn tất cả'}</button>` : ''}
            </div>
            <div class="user-notif-list">${notifItemsHtml}</div>
          </div>

          <div class="drawer-user-quick-grid">
            <button type="button" class="drawer-user-quick-btn" onclick="closeMobileNav(); openUserProfileModal();">
              ${profileSvg} ${isEn ? 'Profile' : 'Hồ sơ'}
            </button>
            <button type="button" class="drawer-user-quick-btn" onclick="closeMobileNav(); openMyOrdersModal();">
              ${ordersSvg} ${isEn ? 'Orders' : 'Đơn SPX'} ${unreadCount > 0 ? `<span class="user-dropdown-item-badge">${unreadCount}</span>` : ''}
            </button>
          </div>
          <button type="button" class="drawer-user-logout-btn" onclick="closeMobileNav(); logout();">
            ${logoutIconSvg} ${isEn ? 'SIGN OUT' : 'ĐĂNG XUẤT'}
          </button>
        </div>
      `;
    }

    if (mobBottomUserLabel) {
      mobBottomUserLabel.textContent = unreadCount > 0 ? `${shortName} (${unreadCount})` : shortName;
    }
    if (mobBottomUserIcon) {
      mobBottomUserIcon.className = 'fa-solid fa-user-check';
      mobBottomUserIcon.style.color = 'var(--color-primary, #dc2626)';
    }
  } else {
    const guestSig = JSON.stringify([0, isEn ? 1 : 0]);
    if (guestSig === window._lastUserHeaderRenderSig && container && container.children.length > 0) {
      return;
    }
    window._lastUserHeaderRenderSig = guestSig;
    if (container) {
      container.innerHTML = `
        <button class="btn-login-clean" onclick="openAuthModal('login')">
          <i class="fa-regular fa-user"></i>
          <span data-i18n="btnSignIn">${isEn ? 'Sign In' : 'Đăng nhập'}</span>
        </button>
      `;
    }

    if (drawerUserArea) {
      drawerUserArea.innerHTML = `
        <div class="drawer-guest-card">
          <div class="drawer-guest-desc">
            ${isEn ? 'Sign in to sync your Cart & AI Chat across devices + 11k SPX shipping' : 'Đăng nhập để đồng bộ Giỏ hàng & Tin nhắn đa thiết bị + Ship SPX 11k'}
          </div>
          <button type="button" class="btn btn-primary" style="width:100%; height:40px; font-size:12.5px; font-weight:800; border-radius:8px; display:flex; align-items:center; justify-content:center; gap:6px;" onclick="closeMobileNav(); openAuthModal('login');">
            <i class="fa-regular fa-user"></i> ${isEn ? 'SIGN IN / REGISTER' : 'ĐĂNG NHẬP / ĐĂNG KÝ'}
          </button>
        </div>
      `;
    }

    if (mobBottomUserLabel) mobBottomUserLabel.textContent = isEn ? 'Sign In' : 'Tài khoản';
    if (mobBottomUserIcon) {
      mobBottomUserIcon.className = 'fa-regular fa-user';
      mobBottomUserIcon.style.color = '';
    }
  }
}

function handleMobileBottomUserClick() {
  if (currentUser) {
    openUserProfileModal();
  } else {
    openAuthModal('login');
  }
}
window.handleMobileBottomUserClick = handleMobileBottomUserClick;

function toggleUserDropdown(e) {
  e.stopPropagation();
  const menu = document.getElementById('userDropdownMenu');
  if (!menu) return;
  const nextActive = !menu.classList.contains('active');
  menu.classList.toggle('active', nextActive);
  if (!nextActive) {
    isUserNotifPanelOpen = false;
    document.getElementById('userNotifCollapsePanel')?.classList.remove('is-open');
    const btn = document.getElementById('btnToggleUserOrderNotifs');
    if (btn) {
      btn.classList.remove('is-open');
      btn.setAttribute('aria-expanded', 'false');
    }
  }
}

// User Profile Modal Logic (Giao diện lớn, to rõ, hiện đại & logic nhất)
function scrollToProfileAddressSection(focusProvince = true) {
  const modalBody = document.querySelector('#userProfileModal .modal-body');
  const section = document.getElementById('profileAddressSection');
  if (section) {
    section.classList.add('is-highlighted');
    setTimeout(() => section.classList.remove('is-highlighted'), 2600);
    if (modalBody) {
      const top = Math.max(0, section.offsetTop - 14);
      modalBody.scrollTo({ top, behavior: 'smooth' });
    } else {
      section.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }
  if (focusProvince) {
    setTimeout(() => {
      document.getElementById('profileProvinceInput')?.focus();
    }, 260);
  }
}
window.scrollToProfileAddressSection = scrollToProfileAddressSection;

function openUserProfileModal(options = {}) {
  if (!currentUser) {
    openAuthModal('login');
    return;
  }
  const modal = document.getElementById('userProfileModal');
  const body = document.getElementById('userProfileModalBody');
  if (!modal || !body) return;

  let totalSpent = Number(currentUser.deliveredSpent || currentUser.totalSpent || 0);
  let totalDeposit = Number(currentUser.totalDeposit || 0);
  let totalOrders = Number(currentUser.totalOrders || 0);
  let pendingSpent = 0;

  if (Array.isArray(myOrdersCache) && myOrdersCache.length > 0) {
    const myUid = Number(currentUser.userId || currentUser.id || 0);
    const myEmail = String(currentUser.email || '').trim().toLowerCase();
    const strictlyOwnedCache = myOrdersCache.filter(o => {
      const oUid = Number(o.userId || o.UserId || (o.customer && (o.customer.userId || o.customer.id)) || 0);
      if (oUid > 0 && myUid > 0) return oUid === myUid;
      if (oUid > 0 && myUid > 0 && oUid !== myUid) return false;
      const oEmail = String(o.email || o.Email || (o.customer && o.customer.email) || '').trim().toLowerCase();
      return Boolean(!oUid && myEmail && oEmail && myEmail === oEmail);
    });

    // 1. CHỈ CÁC ĐƠN ĐÃ GIAO THÀNH CÔNG VÀ KHÁCH ĐÃ NHẬN HÀNG (DELIVERED) MỚI TÍNH VÀO TÍCH LŨY VIP (CHỈ TIỀN HÀNG, KHÔNG TÍNH SHIP)
    const deliveredOrders = strictlyOwnedCache.filter(o => String(o.Status || o.status || '').toUpperCase() === 'DELIVERED');
    const deliveredSum = deliveredOrders.reduce((sum, o) => sum + getOrderGoodsSpent(o), 0);
    const depositSum = deliveredOrders.reduce((sum, o) => sum + Number(o.DepositAmount || o.depositAmount || 0), 0);

    // Đơn đang xử lý hoặc đang chờ giao
    const pendingOrders = strictlyOwnedCache.filter(o => {
      const st = String(o.Status || o.status || '').toUpperCase();
      return st !== 'CANCELLED' && st !== 'DELIVERED';
    });
    pendingSpent = pendingOrders.reduce((sum, o) => sum + getOrderGoodsSpent(o), 0);

    totalSpent = Math.max(totalSpent, deliveredSum);
    totalDeposit = Math.max(totalDeposit, depositSum);
    totalOrders = Math.max(totalOrders, deliveredOrders.length);

    currentUser.totalSpent = totalSpent;
    currentUser.deliveredSpent = totalSpent;
    currentUser.totalDeposit = totalDeposit;
    currentUser.totalOrders = totalOrders;
    try { localStorage.setItem('minigt_user', JSON.stringify(currentUser)); } catch (_) {}
  }

  const pts = Math.max(0, Number(currentUser?.loyalty_points ?? currentUser?.points ?? 0));
  const vip = getCustomerVipInfo(totalSpent);
  const allVipMilestones = [
    { level: 1, name: 'Hạng Đồng', icon: 'fa-shield' },
    { level: 2, name: 'Hạng Bạc', icon: 'fa-medal' },
    { level: 3, name: 'Hạng Vàng', icon: 'fa-award' },
    { level: 4, name: 'VIP Bạch Kim', icon: 'fa-gem' },
    { level: 5, name: 'VIP Kim Cương', icon: 'fa-crown' }
  ];
  const amountToNext = vip.nextTarget ? Math.max(0, vip.nextTarget - totalSpent) : 0;

  if (profileVnAddressSelector && typeof profileVnAddressSelector.destroy === 'function') {
    profileVnAddressSelector.destroy();
    profileVnAddressSelector = null;
  }

  const initialTab = ['profile', 'missions', 'rewards', 'history'].includes(options?.activeTab) ? options.activeTab : 'profile';
  const seasonalOptOut = getSeasonalThemeOptOut();

  body.innerHTML = `
    <!-- Modal Header -->
    <div class="user-profile-modal-header">
      <div>
        <h3 class="user-profile-modal-title">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path><circle cx="12" cy="7" r="4"></circle></svg>
          Hồ sơ hội viên &amp; Địa chỉ nhận hàng
        </h3>
        <p class="user-profile-modal-sub">Thông tin nhận hàng mặc định khi đặt đơn qua SPX Express</p>
      </div>
      <span class="user-pass-tier-badge" style="background:${vip.bg}; color:${vip.color}; border:1px solid ${vip.border};">
        <i class="fa-solid ${vip.icon}"></i>
        <span>${escapeHtml(vip.label)} • ${escapeHtml(vip.rangeLabel || '')}</span>
      </span>
    </div>

    <!-- Thanh điều hướng Hồ sơ & Điểm tích lũy -->
    <div class="profile-hub-tabs" role="tablist">
      <button type="button" class="profile-hub-tab-btn ${initialTab === 'profile' ? 'active' : ''}" id="profileHubTabBtn_profile" onclick="switchProfileHubTab('profile')">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
        <span>Hồ sơ &amp; Địa chỉ</span>
      </button>
      <button type="button" class="profile-hub-tab-btn ${initialTab === 'missions' ? 'active' : ''}" id="profileHubTabBtn_missions" onclick="switchProfileHubTab('missions')">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>
        <span>Nhiệm vụ nhận điểm</span>
      </button>
      <button type="button" class="profile-hub-tab-btn ${initialTab === 'rewards' ? 'active' : ''}" id="profileHubTabBtn_rewards" onclick="switchProfileHubTab('rewards')">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 12 20 22 4 22 4 12"/><rect x="2" y="7" width="20" height="5"/><line x1="12" y1="22" x2="12" y2="7"/></svg>
        <span>Đổi điểm (<strong id="profileHubPtsInline">${pts}</strong>)</span>
      </button>
      <button type="button" class="profile-hub-tab-btn ${initialTab === 'history' ? 'active' : ''}" id="profileHubTabBtn_history" onclick="switchProfileHubTab('history')">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
        <span>Lịch sử điểm</span>
      </button>
    </div>

    <div id="profileHubPane_profile" style="display:${initialTab === 'profile' ? 'block' : 'none'};">

    ${(!currentUser.phone || !currentUser.address || currentUser.isProfileIncomplete) ? `
      <div class="profile-status-banner" id="profileMissingAddressBanner">
        <div class="profile-status-banner-main">
          <div class="profile-status-banner-icon" aria-hidden="true">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"></path><circle cx="12" cy="10" r="3"></circle></svg>
          </div>
          <div class="profile-status-banner-copy">
            <strong>${options && options.justRegistered ? 'Chào mừng hội viên mới! Vui lòng hoàn tất địa chỉ nhận hàng' : 'Cần bổ sung SĐT &amp; Địa chỉ nhận hàng SPX Express'}</strong>
            <span>Tài khoản mới chưa có địa chỉ giao hàng. Hãy chọn địa chỉ chuẩn (Mới 2 cấp hoặc Cũ 3 cấp) để hệ thống tự động điền khi đặt cọc &amp; mua xe.</span>
          </div>
        </div>
        <button type="button" class="profile-status-banner-btn" onclick="scrollToProfileAddressSection(true)">Điền địa chỉ ngay</button>
      </div>
    ` : ''}

    <!-- KHỐI 1: THẺ HỘI VIÊN & TIẾN ĐỘ VIP -->
    <section class="profile-block-card" aria-label="Thẻ hội viên và tiến độ VIP">
      <div class="profile-block-header">
        <h4 class="profile-block-title">
          <i class="fa-solid fa-crown" style="color:#dc2626;"></i> 1. Hạng hội viên &amp; Đặc quyền VIP
        </h4>
        <span class="profile-cod-status ${vip.level >= 4 ? 'is-unlocked' : 'is-locked'}">
          <i class="fa-solid ${vip.level >= 4 ? 'fa-unlock' : 'fa-lock'}"></i>
          ${vip.level >= 4 ? 'Đã mở khóa Ship COD 100%' : 'Ship COD mở từ VIP Bạch Kim (>1TR)'}
        </span>
      </div>
      <div class="user-pass-card user-pass-card-v2 tier-level-${vip.level}">
        <div class="user-pass-header">
          <div class="user-pass-brand">
            <img src="image/logo-minigt.webp" alt="MINI GT" style="height:18px; width:auto; filter:brightness(0) invert(1);">
            <span>MINI GT BIÊN HÒA • COLLECTOR PASS</span>
          </div>
          <div class="user-pass-id-chip">
            ID #${String(currentUser.userId || currentUser.id || '8888').padStart(5, '0')}
          </div>
        </div>

        <div class="user-pass-body user-pass-body-v2">
          <img class="user-pass-avatar" src="${currentUser.avatarUrl || DEFAULT_USER_AVATAR}" alt="${escapeHtml(currentUser.fullName)}" onerror="this.src='image/anh-clone.jpg'">
          <div style="flex:1; min-width:0;">
            <div class="user-pass-name-row">
              <h3 class="user-pass-name">${escapeHtml(currentUser.fullName || 'Hội viên MINI GT')}</h3>
              <span class="user-pass-inline-tier" style="background:${vip.bg}; color:${vip.color}; border-color:${vip.border};">
                <i class="fa-solid ${vip.icon}"></i> ${escapeHtml(vip.label)}
              </span>
            </div>
            <div class="user-pass-email">${escapeHtml(currentUser.email || '')}</div>
            <div class="user-pass-perk-line">${escapeHtml(vip.shortPerk || '')}</div>
          </div>
        </div>

        <div class="user-pass-stats">
          <div class="user-pass-stat-box">
            <div class="user-pass-stat-val" id="collectorPassPointsVal" style="color:#fbbf24;">${pts}</div>
            <div class="user-pass-stat-lbl">Điểm tích lũy</div>
          </div>
          <div class="user-pass-stat-box user-pass-stat-mid">
            <div class="user-pass-stat-val" style="color:#38bdf8;">${totalOrders}</div>
            <div class="user-pass-stat-lbl">Đơn đã nhận</div>
          </div>
          <div class="user-pass-stat-box">
            <div class="user-pass-stat-val" style="color:#4ade80;">${formatVND(totalSpent) || '0đ'}</div>
            <div class="user-pass-stat-lbl">Chi tiêu VIP (Tiền hàng)</div>
          </div>
        </div>

        <div class="user-pass-progress-box">
          <div class="user-pass-progress-head">
            <span>Hạng hiện tại: <strong style="color:#fdba74;">${escapeHtml(vip.label)}</strong> (${formatVND(totalSpent)})</span>
            <span class="user-pass-next-target ${!vip.nextTarget ? 'is-max-tier' : ''}">${vip.nextTarget ? `Còn ${formatVND(amountToNext)} lên ${escapeHtml(vip.nextLabel)}` : 'Đã đạt hạng cao nhất'}</span>
          </div>
          <div class="user-pass-progress-bar">
            <div class="user-pass-progress-fill" style="width:${vip.progressPercent}%;"></div>
          </div>
          <div class="user-pass-milestones" role="list" aria-label="Các cấp bậc hội viên">
            ${allVipMilestones.map(m => {
              const stateCls = m.level < vip.level ? 'is-done' : (m.level === vip.level ? 'is-active' : 'is-upcoming');
              return `
                <div class="user-pass-milestone ${stateCls}" role="listitem">
                  <span class="milestone-dot"><i class="fa-solid ${m.level < vip.level ? 'fa-check' : m.icon}"></i></span>
                  <span class="milestone-name">${escapeHtml(m.name)}</span>
                </div>
              `;
            }).join('')}
          </div>
          ${pendingSpent > 0 ? `
            <div class="user-pass-pending-note">
              Đang có <strong>${formatVND(pendingSpent)}</strong> tiền hàng từ đơn chờ nhận (không tính phí ship).
            </div>
          ` : ''}
        </div>
      </div>
    </section>

    <form onsubmit="handleUpdateUserProfile(event)" class="profile-edit-form">
      <!-- KHỐI 2: THÔNG TIN CÁ NHÂN & ĐỔI MẬT KHẨU -->
      <section class="profile-block-card" aria-label="Thông tin cá nhân và mật khẩu">
        <div class="profile-block-header">
          <h4 class="profile-block-title">
            <i class="fa-solid fa-user" style="color:#dc2626;"></i> 2. Thông tin cá nhân &amp; Đổi mật khẩu
          </h4>
        </div>

        <div class="profile-form-grid" style="margin-top:0;">
          <div class="auth-input-group">
            <label class="auth-label" for="profileFullName">Họ và tên người nhận hàng <span class="required-star">*</span></label>
            <div class="profile-clean-box">
              <input type="text" id="profileFullName" class="profile-clean-input" value="${escapeHtml(currentUser.fullName || '')}" required placeholder="Nhập họ và tên người nhận">
            </div>
          </div>

          <div class="auth-input-group">
            <label class="auth-label" for="profilePhone">Số điện thoại nhận hàng <span class="required-star">*</span></label>
            <div class="profile-clean-box">
              <input type="tel" id="profilePhone" class="profile-clean-input" value="${escapeHtml(currentUser.phone || '')}" placeholder="Nhập số điện thoại liên hệ" required pattern="[0-9]{10,11}">
            </div>
          </div>

          <div class="auth-input-group full-width">
            <label class="auth-label" for="profileEmail">Email tài khoản</label>
            <div class="profile-clean-box is-readonly">
              <input type="email" id="profileEmail" class="profile-clean-input" value="${escapeHtml(currentUser.email || '')}" disabled>
            </div>
          </div>
        </div>

        <div class="profile-password-row">
          <div class="profile-password-head">
            <span class="auth-label" style="margin:0;">
              <i class="fa-solid fa-key" style="color:#dc2626;"></i> Mật khẩu đăng nhập
            </span>
            <span style="font-size:11px; font-weight:700; color:${currentUser.hasPassword ? '#15803d' : '#1d4ed8'};">
              ${currentUser.hasPassword ? 'Đã liên kết mật khẩu' : 'Đăng nhập qua Google'}
            </span>
          </div>

          ${currentUser.hasPassword ? `
            <div class="profile-password-summary">
              <div class="profile-pwd-masked">••••••••••••</div>
              <button type="button" id="btnToggleChangePwd" onclick="toggleProfilePasswordEdit()" class="btn btn-sm btn-outline">
                <i class="fa-solid fa-pen-to-square"></i> Đổi mật khẩu
              </button>
            </div>

            <div id="profilePasswordChangeArea" style="display: none; margin-top: 10px; padding-top: 10px; border-top: 1px dashed #cbd5e1;">
              <div style="margin-bottom: 10px;">
                <label class="auth-label" for="profileOldPassword" style="margin-bottom:4px;">Mật khẩu cũ (hiện tại) <span class="required-star">*</span></label>
                <div class="profile-clean-box">
                  <input type="password" id="profileOldPassword" class="profile-clean-input" placeholder="Nhập mật khẩu hiện tại..." autocomplete="current-password">
                  <button type="button" onclick="togglePasswordInput('profileOldPassword', this)" class="profile-pwd-toggle-eye" title="Xem/Ẩn">
                    <i class="fa-regular fa-eye"></i>
                  </button>
                </div>
              </div>
              <div class="profile-form-grid" style="margin-top:0;">
                <div>
                  <label class="auth-label" for="profileNewPassword" style="margin-bottom:4px;">Mật khẩu mới <span class="required-star">*</span></label>
                  <div class="profile-clean-box">
                    <input type="password" id="profileNewPassword" class="profile-clean-input" placeholder="Tối thiểu 6 ký tự" autocomplete="new-password">
                    <button type="button" onclick="togglePasswordInput('profileNewPassword', this)" class="profile-pwd-toggle-eye" title="Xem/Ẩn">
                      <i class="fa-regular fa-eye"></i>
                    </button>
                  </div>
                </div>
                <div>
                  <label class="auth-label" for="profileConfirmPassword" style="margin-bottom:4px;">Xác nhận mật khẩu mới <span class="required-star">*</span></label>
                  <div class="profile-clean-box">
                    <input type="password" id="profileConfirmPassword" class="profile-clean-input" placeholder="Nhập lại mật khẩu mới" autocomplete="new-password">
                    <button type="button" onclick="togglePasswordInput('profileConfirmPassword', this)" class="profile-pwd-toggle-eye" title="Xem/Ẩn">
                      <i class="fa-regular fa-eye"></i>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ` : `
            <div class="profile-form-grid" style="margin-top:0;">
              <div>
                <label class="auth-label" for="profileNewPassword" style="margin-bottom:4px;">Tạo mật khẩu riêng (tùy chọn)</label>
                <div class="profile-clean-box">
                  <input type="password" id="profileNewPassword" class="profile-clean-input" placeholder="Tối thiểu 6 ký tự" autocomplete="new-password">
                  <button type="button" onclick="togglePasswordInput('profileNewPassword', this)" class="profile-pwd-toggle-eye" title="Xem/Ẩn">
                    <i class="fa-regular fa-eye"></i>
                  </button>
                </div>
              </div>
              <div>
                <label class="auth-label" for="profileConfirmPassword" style="margin-bottom:4px;">Xác nhận mật khẩu</label>
                <div class="profile-clean-box">
                  <input type="password" id="profileConfirmPassword" class="profile-clean-input" placeholder="Nhập lại mật khẩu" autocomplete="new-password">
                  <button type="button" onclick="togglePasswordInput('profileConfirmPassword', this)" class="profile-pwd-toggle-eye" title="Xem/Ẩn">
                    <i class="fa-regular fa-eye"></i>
                  </button>
                </div>
              </div>
            </div>
          `}
        </div>
      </section>

      <!-- KHỐI 3: ĐỊA CHỈ MẶC ĐỊNH SPX EXPRESS & GHI CHÚ -->
      <section class="profile-block-card profile-address-card" id="profileAddressSection" aria-label="Địa chỉ mặc định SPX Express và ghi chú">
        <div class="profile-block-header">
          <h4 class="profile-block-title">
            <i class="fa-solid fa-location-dot" style="color:#dc2626;"></i> 3. Địa chỉ mặc định SPX Express &amp; Ghi chú
          </h4>
          <span class="profile-spx-status ${(!currentUser.address || currentUser.isProfileIncomplete) ? 'is-pending' : 'is-ready'}">
            <i class="fa-solid ${(!currentUser.address || currentUser.isProfileIncomplete) ? 'fa-circle-exclamation' : 'fa-truck-fast'}"></i>
            ${(!currentUser.address || currentUser.isProfileIncomplete) ? 'Chưa hoàn tất' : 'Sẵn sàng giao SPX'}
          </span>
        </div>

        ${(!currentUser.address || currentUser.isProfileIncomplete) ? `
          <div class="profile-address-onboarding-hint">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="16" x2="12" y2="12"></line><line x1="12" y1="8" x2="12.01" y2="8"></line></svg>
            <span><strong>Bước hoàn tất địa chỉ:</strong> Chọn Tỉnh/Thành phố, Phường/Xã (theo chuẩn Mới 2 cấp hoặc Cũ 3 cấp) và nhập số nhà để hệ thống tự động điền khi bạn mua hàng.</span>
          </div>
        ` : ''}

        <div id="profileVnAddressMount"></div>

        <div class="auth-input-group profile-note-group">
          <div class="profile-note-head">
            <label class="auth-label" for="profileDeliveryNote" style="margin:0;">Ghi chú giao hàng mặc định</label>
            <span class="profile-note-hint">Tự động đính kèm khi đặt đơn</span>
          </div>
          <div class="profile-clean-box">
            <input type="text" id="profileDeliveryNote" class="profile-clean-input" value="${escapeHtml(currentUser.deliveryNote || '')}" placeholder="VD: Gọi trước khi giao, bọc chống sốc kỹ hộp xe...">
          </div>
          <div class="profile-note-chips" role="group" aria-label="Gợi ý ghi chú giao hàng">
            <button type="button" class="profile-note-chip" onclick="applyProfileDeliveryNoteChip('Gọi trước khi giao')">Gọi trước khi giao</button>
            <button type="button" class="profile-note-chip" onclick="applyProfileDeliveryNoteChip('Giao giờ hành chính')">Giao giờ hành chính</button>
            <button type="button" class="profile-note-chip" onclick="applyProfileDeliveryNoteChip('Bọc chống sốc kỹ hộp xe')">Bọc chống sốc kỹ hộp xe</button>
            <button type="button" class="profile-note-chip" onclick="applyProfileDeliveryNoteChip('Gửi bảo vệ / lễ tân')">Gửi bảo vệ / lễ tân</button>
          </div>
        </div>

        <div class="profile-actions-row">
          <button type="submit" id="btnSaveProfile" class="profile-btn-save">
            <i class="fa-solid fa-floppy-disk"></i> Lưu thay đổi
          </button>
          <button type="button" class="btn btn-outline profile-btn-orders" onclick="closeModal('userProfileModal'); openMyOrdersModal();">
            <i class="fa-solid fa-box-archive"></i> Đơn hàng của tôi
          </button>
        </div>

        <div class="profile-logout-row" style="display:flex; align-items:center; justify-content:space-between; gap:12px; flex-wrap:wrap;">
          <label style="display:inline-flex; align-items:center; gap:10px; font-size:12.5px; font-weight:700; color:var(--text-secondary,#475569); cursor:pointer;">
            <span class="settings-toggle-switch">
              <input type="checkbox" id="toggleSeasonalThemeProfile" ${!seasonalOptOut ? 'checked' : ''} onchange="setSeasonalThemePreference(this.checked)">
              <span class="settings-toggle-slider"></span>
            </span>
            <span>Hiển thị giao diện chủ đề lễ hội</span>
          </label>
          <button type="button" class="profile-logout-btn" onclick="closeModal('userProfileModal'); logout();">
            <i class="fa-solid fa-right-from-bracket"></i> Đăng xuất
          </button>
        </div>
      </section>
    </form>
    </div><!-- /#profileHubPane_profile -->

    <div id="profileHubPane_missions" style="display:${initialTab === 'missions' ? 'block' : 'none'};"></div>
    <div id="profileHubPane_rewards" style="display:${initialTab === 'rewards' ? 'block' : 'none'};"></div>
    <div id="profileHubPane_history" style="display:${initialTab === 'history' ? 'block' : 'none'};"></div>
  `;

  const mountEl = document.getElementById('profileVnAddressMount');
  if (mountEl && typeof window.VNAddressSelector === 'function') {
    profileVnAddressSelector = new window.VNAddressSelector({
      containerEl: mountEl,
      prefix: 'profile',
      initialValue: {
        address_type: currentUser.address_type ?? currentUser.addressType ?? 'new',
        province_code: currentUser.province_code ?? currentUser.provinceCode ?? null,
        province_name: currentUser.province_name ?? currentUser.provinceName ?? currentUser.city ?? null,
        district_code: currentUser.district_code ?? currentUser.districtCode ?? null,
        district_name: currentUser.district_name ?? currentUser.districtName ?? null,
        ward_code: currentUser.ward_code ?? currentUser.wardCode ?? null,
        ward_name: currentUser.ward_name ?? currentUser.wardName ?? null,
        street_detail: currentUser.street_detail ?? currentUser.streetDetail ?? '',
        address: currentUser.address || ''
      }
    });
  }

  modal.classList.add('active');
  syncSeasonalThemeSwitchUI();

  if (initialTab !== 'profile') {
    loadLoyaltyHubOverview(true);
  } else {
    loadLoyaltyHubOverview(false);
  }

  if (options && (options.justRegistered || options.promptReason === 'missing_address')) {
    setTimeout(() => {
      scrollToProfileAddressSection(true);
    }, 180);
  }
}

let cachedLoyaltyOverview = null;
let loyalty15sCountdownTimer = null;

function syncUserLoyaltyPointsEverywhere(nextPts) {
  const clean = Math.max(0, Number(nextPts || 0));
  if (currentUser) {
    currentUser.loyalty_points = clean;
    currentUser.points = clean;
    try { localStorage.setItem('minigt_user', JSON.stringify(currentUser)); } catch (_) {}
  }
  const passEl = document.getElementById('collectorPassPointsVal');
  if (passEl) passEl.textContent = String(clean);
  const inlineEl = document.getElementById('profileHubPtsInline');
  if (inlineEl) inlineEl.textContent = String(clean);
  updateUserHeaderUI();
}

function stopLoyaltyBrowseTimer() {
  if (loyalty15sCountdownTimer) {
    clearInterval(loyalty15sCountdownTimer);
    loyalty15sCountdownTimer = null;
  }
}

function switchProfileHubTab(tabName) {
  const valid = ['profile', 'missions', 'rewards', 'history'].includes(tabName) ? tabName : 'profile';
  ['profile', 'missions', 'rewards', 'history'].forEach(t => {
    const pane = document.getElementById(`profileHubPane_${t}`);
    const btn = document.getElementById(`profileHubTabBtn_${t}`);
    if (pane) pane.style.display = t === valid ? 'block' : 'none';
    if (btn) btn.classList.toggle('active', t === valid);
  });
  if (valid !== 'profile') {
    if (cachedLoyaltyOverview) renderLoyaltyHubTabs(cachedLoyaltyOverview);
    loadLoyaltyHubOverview(true);
  }
}
window.switchProfileHubTab = switchProfileHubTab;

async function loadLoyaltyHubOverview(renderNow = true) {
  if (!currentToken) return;
  if (renderNow && !cachedLoyaltyOverview) {
    ['missions', 'rewards', 'history'].forEach(t => {
      const p = document.getElementById(`profileHubPane_${t}`);
      if (p) p.innerHTML = '<div style="padding:24px; text-align:center; color:#64748b; font-size:13px;"><i class="fa-solid fa-spinner fa-spin"></i> Đang tải dữ liệu điểm tích lũy...</div>';
    });
  }
  try {
    const res = await api.get('/api/loyalty/overview');
    if (res && res.success && res.data) {
      cachedLoyaltyOverview = res.data;
      syncUserLoyaltyPointsEverywhere(res.data.points);
      if (renderNow || !document.getElementById('profileHubPane_missions')?.innerHTML.trim()) {
        renderLoyaltyHubTabs(res.data);
      }
    }
  } catch (err) {
    if (renderNow) {
      const mp = document.getElementById('profileHubPane_missions');
      if (mp) mp.innerHTML = `<div style="padding:18px; color:#dc2626; font-size:13px;">Không tải được dữ liệu điểm tích lũy: ${escapeHtml(err?.message || 'Lỗi mạng')}</div>`;
    }
  }
}

function getRemainingBrowseSeconds() {
  const started = Number(window.__loyaltyBrowseStartedAt || Date.now());
  const elapsed = Math.floor((Date.now() - started) / 1000);
  return Math.max(0, 15 - elapsed);
}

function renderLoyaltyHubTabs(data) {
  stopLoyaltyBrowseTimer();
  const points = Math.max(0, Number(data?.points || 0));
  const missions = Array.isArray(data?.missions) ? data.missions : [];
  const rewards = Array.isArray(data?.rewards) ? data.rewards : [];
  const txs = Array.isArray(data?.recent_transactions) ? data.recent_transactions : [];
  const redemptions = Array.isArray(data?.redemptions) ? data.redemptions : [];

  const missionsPane = document.getElementById('profileHubPane_missions');
  if (missionsPane) {
    const systemMissions = missions.filter(m => m.is_system);
    const eventMissions = missions.filter(m => !m.is_system);

    const getMissionIconSvg = (mType) => {
      if (mType === 'first_login') return '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="8.5" cy="7" r="4"/><line x1="20" y1="8" x2="20" y2="14"/><line x1="23" y1="11" x2="17" y2="11"/></svg>';
      if (mType === 'daily_login') return '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/><path d="M9 16l2 2 4-4"/></svg>';
      if (mType === 'daily_browse_15s') return '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>';
      if (mType === 'order_placed') return '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"/><line x1="3" y1="6" x2="21" y2="6"/></svg>';
      if (mType === 'order_delivered') return '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>';
      return '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>';
    };

    const buildMissionCard = (m) => {
      const mType = String(m.mission_type || '').toLowerCase();
      const isOrderAuto = mType === 'order_placed' || mType === 'order_delivered';
      const isBrowse15s = mType === 'daily_browse_15s';
      const remSec = isBrowse15s && !m.claimed ? getRemainingBrowseSeconds() : 0;

      let actionHtml = '';
      if (m.claimed) {
        actionHtml = '<span style="display:inline-flex; align-items:center; gap:6px; font-size:12px; font-weight:800; color:#059669;"><i class="fa-solid fa-circle-check"></i> Đã nhận thưởng</span>';
      } else if (isOrderAuto) {
        actionHtml = `<span style="font-size:11.5px; font-weight:600; color:#475569;">Tự động cộng khi đặt / nhận hàng • <em>Hủy đơn sẽ thu hồi điểm</em></span>`;
      } else if (isBrowse15s && remSec > 0) {
        actionHtml = `<button type="button" id="btnClaimMission_${escapeHtml(m.code)}" class="btn btn-sm btn-primary" disabled onclick="handleClaimLoyaltyMission('${escapeHtml(m.code)}')">Đang khám phá web (<span id="browse15sCountdown">${remSec}</span>s)</button>`;
      } else if (m.claimable) {
        actionHtml = `<button type="button" id="btnClaimMission_${escapeHtml(m.code)}" class="btn btn-sm btn-primary" onclick="handleClaimLoyaltyMission('${escapeHtml(m.code)}')">Nhận +${Number(m.points_reward || 0)} điểm</button>`;
      } else {
        actionHtml = '<span style="font-size:11.5px; color:#94a3b8;">Hiện chưa khả dụng</span>';
      }

      const endNote = m.end_at ? `<div style="font-size:11px; color:#b45309; margin-top:4px; font-weight:600;">Hạn sự kiện: ${new Date(m.end_at).toLocaleDateString('vi-VN')}</div>` : '';

      return `
        <div class="loyalty-mission-card ${m.claimed ? 'is-claimed' : ''}">
          <div>
            <div class="loyalty-mission-head">
              <div class="loyalty-mission-title-wrap">
                <span class="loyalty-mission-icon" aria-hidden="true">${getMissionIconSvg(mType)}</span>
                <strong style="font-size:13.5px; line-height:1.35; color:var(--text-primary,#0f172a);">${escapeHtml(m.title)}</strong>
              </div>
              <span class="loyalty-pts-pill">+${Number(m.points_reward || 0)} điểm</span>
            </div>
            <p style="font-size:12px; color:var(--text-secondary,#475569); margin:8px 0 0; line-height:1.45;">${escapeHtml(m.description || '')}</p>
            ${endNote}
          </div>
          <div class="loyalty-mission-foot">${actionHtml}</div>
        </div>
      `;
    };

    missionsPane.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:14px; padding:12px 16px; border-radius:10px; background:var(--bg-surface-alt,#f8fafc); border:1px solid var(--border-subtle,#e2e8f0);">
        <div style="font-size:13.5px; color:var(--text-primary,#0f172a);">Điểm hiện có: <strong style="color:#d97706; font-size:17px;">${points} điểm</strong></div>
        <button type="button" class="btn btn-sm btn-outline" onclick="switchProfileHubTab('rewards')">Đổi quà ngay</button>
      </div>
      <h4 style="font-size:13px; font-weight:800; margin:0 0 10px; color:var(--text-primary,#0f172a);">Nhiệm vụ hằng ngày &amp; Tài khoản</h4>
      <div class="loyalty-mission-grid" style="${eventMissions.length ? 'margin-bottom:18px;' : ''}">
        ${systemMissions.map(buildMissionCard).join('') || '<div style="color:#64748b; font-size:12.5px;">Chưa có nhiệm vụ hệ thống.</div>'}
      </div>
      ${eventMissions.length ? `
        <h4 style="font-size:13px; font-weight:800; margin:0 0 10px; color:var(--text-primary,#0f172a);">Nhiệm vụ dịp lễ (Giới hạn thời gian)</h4>
        <div class="loyalty-mission-grid">
          ${eventMissions.map(buildMissionCard).join('')}
        </div>
      ` : ''}
    `;

    const browseMission = missions.find(m => String(m.mission_type || '').toLowerCase() === 'daily_browse_15s' && !m.claimed);
    if (browseMission && getRemainingBrowseSeconds() > 0) {
      loyalty15sCountdownTimer = setInterval(() => {
        if (!document.getElementById('userProfileModal')?.classList.contains('active')) {
          stopLoyaltyBrowseTimer();
          return;
        }
        const rem = getRemainingBrowseSeconds();
        const cdEl = document.getElementById('browse15sCountdown');
        const btn = document.getElementById(`btnClaimMission_${browseMission.code}`);
        if (rem <= 0) {
          stopLoyaltyBrowseTimer();
          if (btn) {
            btn.disabled = false;
            btn.textContent = `Nhận +${Number(browseMission.points_reward || 0)} điểm`;
          }
        } else if (cdEl) {
          cdEl.textContent = String(rem);
        }
      }, 500);
    }
  }

  const rewardsPane = document.getElementById('profileHubPane_rewards');
  if (rewardsPane) {
    const voucherRewards = rewards.filter(r => r.reward_type === 'voucher');
    const productRewards = rewards.filter(r => r.reward_type === 'product');

    const buildRewardCard = (r) => {
      const canRedeem = Boolean(r.can_redeem);
      const quotaLeft = r.stock_limit != null ? Math.max(0, Number(r.stock_limit) - Number(r.redeemed_count || 0)) : null;
      const thumb = r.image_url ? resolveStorefrontImageUrl(r.image_url) : 'image/hero-banner.jpg';
      return `
        <div class="loyalty-reward-card">
          <div style="display:flex; gap:10px; align-items:flex-start;">
            ${r.reward_type === 'product' ? `<img src="${escapeHtml(thumb)}" alt="${escapeHtml(r.title)}" class="loyalty-reward-thumb" onerror="this.src='image/hero-banner.jpg'">` : ''}
            <div style="flex:1; min-width:0;">
              <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:6px;">
                <strong style="font-size:13.5px; color:var(--text-primary,#0f172a);">${escapeHtml(r.title)}</strong>
                <span class="loyalty-pts-pill">${Number(r.points_cost || 0)} điểm</span>
              </div>
              <p style="font-size:12px; color:var(--text-secondary,#475569); margin:5px 0 0; line-height:1.4;">${escapeHtml(r.description || '')}</p>
              ${quotaLeft !== null ? `<div style="font-size:11px; color:#64748b; margin-top:4px;">Còn lại: <strong>${quotaLeft}</strong> suất</div>` : ''}
            </div>
          </div>
          <button type="button" class="btn btn-sm ${canRedeem ? 'btn-primary' : 'btn-outline'}" ${canRedeem ? '' : 'disabled'} onclick="handleRedeemLoyaltyReward(${Number(r.id)})">
            ${r.out_of_stock ? 'Đã hết suất' : (points < r.points_cost ? `Thiếu ${r.points_cost - points} điểm` : (r.reward_type === 'product' ? 'Đổi mô hình' : 'Đổi lấy mã Voucher'))}
          </button>
        </div>
      `;
    };

    rewardsPane.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:12px; padding:10px 14px; border-radius:10px; background:var(--bg-surface-alt,#f8fafc); border:1px solid var(--border-subtle,#e2e8f0);">
        <div style="font-size:13px;">Số dư điểm của bạn: <strong style="color:#d97706; font-size:16px;">${points} điểm</strong></div>
        <button type="button" class="btn btn-sm btn-outline" onclick="switchProfileHubTab('missions')">Làm nhiệm vụ thêm</button>
      </div>
      <div id="loyaltyRedeemResultMount"></div>
      <h4 style="font-size:13px; font-weight:800; margin:0 0 8px;">Voucher giảm giá cá nhân (Dùng ngay lúc thanh toán)</h4>
      <div class="loyalty-reward-grid" style="margin-bottom:16px;">
        ${voucherRewards.length ? voucherRewards.map(buildRewardCard).join('') : '<div style="color:#64748b; font-size:12.5px;">Chưa có Voucher đổi điểm.</div>'}
      </div>
      <h4 style="font-size:13px; font-weight:800; margin:0 0 8px;">Mô hình xe đổi bằng điểm (Liên hệ Admin / Zalo 0981903400 nhận xe)</h4>
      <div class="loyalty-reward-grid">
        ${productRewards.length ? productRewards.map(buildRewardCard).join('') : '<div style="color:#64748b; font-size:12.5px;">Chưa có mô hình đổi điểm.</div>'}
      </div>
    `;
  }

  const historyPane = document.getElementById('profileHubPane_history');
  if (historyPane) {
    historyPane.innerHTML = `
      <h4 style="font-size:13px; font-weight:800; margin:0 0 8px;">Quà đã đổi của bạn (${redemptions.length})</h4>
      ${redemptions.length ? `
        <div style="display:flex; flex-direction:column; gap:8px; margin-bottom:16px;">
          ${redemptions.map(rd => {
            const code = rd.coupon_code || rd.redemption_code || rd.order_code || '';
            const isProd = rd.reward_type === 'product';
            return `
              <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; padding:10px 12px; border-radius:8px; border:1px solid var(--border-subtle,#e2e8f0); background:var(--bg-surface,#ffffff);">
                <div>
                  <strong style="font-size:13px;">${escapeHtml(rd.reward_title)}</strong>
                  <div style="font-size:11.5px; color:#64748b;">-${Number(rd.points_spent || 0)} điểm • ${new Date(rd.created_at).toLocaleString('vi-VN')} ${isProd ? `• ${rd.status === 'COMPLETED' ? 'Đã xử lý' : 'Chờ liên hệ Zalo 0981903400'}` : ''}</div>
                </div>
                ${code ? `<button type="button" class="btn btn-sm btn-outline" onclick="copyTextQuick('${escapeHtml(code)}')">Sao chép mã: <strong>${escapeHtml(code)}</strong></button>` : ''}
              </div>
            `;
          }).join('')}
        </div>
      ` : '<div style="color:#64748b; font-size:12.5px; margin-bottom:16px;">Bạn chưa đổi phần quà nào.</div>'}

      <h4 style="font-size:13px; font-weight:800; margin:0 0 8px;">Lịch sử biến động điểm gần đây</h4>
      <div style="overflow-x:auto; border:1px solid var(--border-subtle,#e2e8f0); border-radius:10px;">
        <table style="width:100%; border-collapse:collapse; font-size:12.5px;">
          <thead>
            <tr style="background:var(--bg-surface-alt,#f8fafc); text-align:left;">
              <th style="padding:8px 10px;">Thời gian</th>
              <th style="padding:8px 10px;">Nội dung</th>
              <th style="padding:8px 10px; text-align:right;">Biến động</th>
              <th style="padding:8px 10px; text-align:right;">Số dư</th>
            </tr>
          </thead>
          <tbody>
            ${txs.length ? txs.map(tx => {
              const delta = Number(tx.delta_points || 0);
              return `
                <tr style="border-top:1px solid var(--border-subtle,#e2e8f0);">
                  <td style="padding:8px 10px; color:#64748b; white-space:nowrap;">${new Date(tx.created_at).toLocaleString('vi-VN')}</td>
                  <td style="padding:8px 10px;">${escapeHtml(tx.note || tx.type)}</td>
                  <td style="padding:8px 10px; text-align:right; font-weight:800; color:${delta >= 0 ? '#059669' : '#dc2626'};">${delta >= 0 ? `+${delta}` : delta}</td>
                  <td style="padding:8px 10px; text-align:right; font-weight:700;">${Number(tx.balance_after || 0)}</td>
                </tr>
              `;
            }).join('') : '<tr><td colspan="4" style="padding:14px; text-align:center; color:#64748b;">Chưa có giao dịch điểm nào.</td></tr>'}
          </tbody>
        </table>
      </div>
    `;
  }
}

function copyTextQuick(text) {
  if (!text) return;
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text).then(() => {
      showToast(`Đã sao chép mã: ${text}`, 'success');
    }).catch(() => {});
  } else {
    showToast(`Mã của bạn: ${text}`, 'info');
  }
}
window.copyTextQuick = copyTextQuick;

async function handleClaimLoyaltyMission(code) {
  try {
    const res = await api.post('/api/loyalty/missions/claim', { mission_code: code });
    if (res && res.success) {
      showToast(`Nhận thành công +${res.data?.points_awarded || 0} điểm!`, 'success');
      syncUserLoyaltyPointsEverywhere(res.data?.points_balance ?? 0);
      await loadLoyaltyHubOverview(true);
    } else {
      showToast(res?.message || 'Không thể nhận điểm nhiệm vụ', 'error');
    }
  } catch (err) {
    showToast(err?.message || 'Không thể nhận điểm nhiệm vụ', 'error');
  }
}
window.handleClaimLoyaltyMission = handleClaimLoyaltyMission;

async function handleRedeemLoyaltyReward(rewardId) {
  const reward = (cachedLoyaltyOverview?.rewards || []).find(r => Number(r.id) === Number(rewardId));
  if (!reward) return;
  const { confirmed } = await showStoreConfirm({
    type: 'primary',
    title: 'Xác nhận đổi điểm tích lũy',
    message: `Bạn muốn dùng ${reward.points_cost} điểm để đổi "${reward.title}"?`,
    confirmText: 'Đổi ngay',
    cancelText: 'Hủy'
  });
  if (!confirmed) return;

  try {
    const res = await api.post('/api/loyalty/redeem', { reward_id: rewardId });
    if (res && res.success && res.data) {
      const d = res.data;
      syncUserLoyaltyPointsEverywhere(d.balance_after ?? d.points_balance ?? 0);
      await loadLoyaltyHubOverview(true);
      const mount = document.getElementById('loyaltyRedeemResultMount');
      if (d.reward_type === 'voucher' && d.coupon_code) {
        showToast(`Đổi Voucher thành công: ${d.coupon_code}`, 'success', 5000);
        if (mount) {
          mount.innerHTML = `
            <div class="loyalty-gift-result-box" style="margin-bottom:14px;">
              <strong>Đổi Voucher thành công!</strong>
              <div style="font-size:12.5px; margin-top:4px;">Hãy dán mã này vào ô Mã giảm giá khi thanh toán đơn hàng:</div>
              <div class="loyalty-code-copy-bar">
                <span>${escapeHtml(d.coupon_code)}</span>
                <button type="button" class="btn btn-sm btn-primary" onclick="copyTextQuick('${escapeHtml(d.coupon_code)}')">Sao chép mã</button>
              </div>
            </div>
          `;
        }
      } else if (d.reward_type === 'product') {
        const giftCode = d.redemption_code || d.order_code || '';
        showToast('Đổi mô hình thành công! Vui lòng liên hệ Zalo 0981903400.', 'success', 6000);
        if (mount) {
          mount.innerHTML = `
            <div class="loyalty-gift-result-box" style="margin-bottom:14px;">
              <strong>Đổi mô hình thành công!</strong>
              <p style="font-size:12.5px; margin:6px 0 8px; line-height:1.5;">
                Vui lòng liên hệ Admin hoặc Zalo <strong>0981903400</strong> (kèm mã đổi quà và tài khoản của bạn) để trao đổi và Admin tạo đơn riêng cho bạn.
              </p>
              <div class="loyalty-code-copy-bar">
                <span>${escapeHtml(giftCode)}</span>
                <div style="display:flex; gap:6px;">
                  <button type="button" class="btn btn-sm btn-outline" onclick="copyTextQuick('${escapeHtml(giftCode)}')">Sao chép mã</button>
                  <a href="https://zalo.me/0981903400" target="_blank" rel="noopener noreferrer" class="btn btn-sm btn-primary">Mở Zalo 0981903400</a>
                </div>
              </div>
            </div>
          `;
        }
      }
    } else {
      showToast(res?.message || 'Đổi quà thất bại', 'error');
    }
  } catch (err) {
    showToast(err?.message || 'Đổi quà thất bại', 'error');
  }
}
window.handleRedeemLoyaltyReward = handleRedeemLoyaltyReward;

function applyProfileDeliveryNoteChip(noteText) {
  const input = document.getElementById('profileDeliveryNote');
  if (!input || !noteText) return;
  const clean = String(noteText).trim();
  const parts = String(input.value || '')
    .split(',')
    .map(s => s.trim())
    .filter(Boolean);
  const existsIdx = parts.findIndex(p => p.toLowerCase() === clean.toLowerCase());
  if (existsIdx >= 0) {
    parts.splice(existsIdx, 1);
  } else {
    parts.push(clean);
  }
  input.value = parts.join(', ');
  input.focus();
}
window.applyProfileDeliveryNoteChip = applyProfileDeliveryNoteChip;

function toggleProfilePasswordEdit() {
  const area = document.getElementById('profilePasswordChangeArea');
  const btn = document.getElementById('btnToggleChangePwd');
  if (!area) return;
  const isHidden = area.style.display === 'none';
  area.style.display = isHidden ? 'block' : 'none';
  if (btn) {
    btn.innerHTML = isHidden
      ? '<i class="fa-solid fa-xmark"></i> Hủy đổi mật khẩu'
      : '<i class="fa-solid fa-pen-to-square"></i> Đổi mật khẩu';
    btn.style.color = isHidden ? '#dc2626' : '#1e293b';
  }
  if (isHidden) {
    document.getElementById('profileOldPassword')?.focus();
  } else {
    const pOld = document.getElementById('profileOldPassword');
    const p1 = document.getElementById('profileNewPassword');
    const p2 = document.getElementById('profileConfirmPassword');
    if (pOld) pOld.value = '';
    if (p1) p1.value = '';
    if (p2) p2.value = '';
  }
}

function togglePasswordInput(inputId, btn) {
  const input = document.getElementById(inputId);
  if (!input) return;
  const isPwd = input.type === 'password';
  input.type = isPwd ? 'text' : 'password';
  const icon = btn?.querySelector('i');
  if (icon) {
    icon.className = isPwd ? 'fa-regular fa-eye-slash' : 'fa-regular fa-eye';
  }
}

async function handleUpdateUserProfile(e) {
  e.preventDefault();
  if (!currentUser) return;

  const fullName = document.getElementById('profileFullName')?.value.trim();
  const phone = document.getElementById('profilePhone')?.value.trim();
  const deliveryNote = document.getElementById('profileDeliveryNote')?.value.trim() || '';
  const oldPassword = document.getElementById('profileOldPassword')?.value.trim() || '';
  const newPassword = document.getElementById('profileNewPassword')?.value.trim() || '';
  const confirmPassword = document.getElementById('profileConfirmPassword')?.value.trim() || '';

  if (!fullName || !phone) {
    showToast('Vui lòng điền đầy đủ Họ tên và Số điện thoại nhận hàng!', 'error');
    return;
  }
  if (!isValidVNPhoneClient(phone)) {
    showToast('Số điện thoại nhận hàng không đúng định dạng (10–11 chữ số)!', 'error');
    document.getElementById('profilePhone')?.focus();
    return;
  }

  let addrVal = {
    address_type: normalizeAddrTypeValue(currentUser.address_type ?? currentUser.addressType),
    province_code: currentUser.province_code ?? currentUser.provinceCode ?? null,
    province_name: currentUser.province_name ?? currentUser.provinceName ?? null,
    district_code: currentUser.district_code ?? currentUser.districtCode ?? null,
    district_name: currentUser.district_name ?? currentUser.districtName ?? null,
    ward_code: currentUser.ward_code ?? currentUser.wardCode ?? null,
    ward_name: currentUser.ward_name ?? currentUser.wardName ?? null,
    street_detail: currentUser.street_detail ?? currentUser.streetDetail ?? '',
    address: currentUser.address || ''
  };

  if (profileVnAddressSelector) {
    const addrCheck = profileVnAddressSelector.validate();
    if (!addrCheck.valid) {
      showToast(addrCheck.message || 'Vui lòng chọn đầy đủ địa chỉ nhận hàng!', 'error');
      if (addrCheck.firstInvalidEl && typeof addrCheck.firstInvalidEl.focus === 'function') {
        addrCheck.firstInvalidEl.focus();
      }
      return;
    }
    addrVal = profileVnAddressSelector.getValue();
  }

  const address = addrVal.address;
  const addressType = addrVal.address_type;
  const city = addrVal.province_name || '';

  // Xác thực khi người dùng đổi mật khẩu
  if (currentUser.hasPassword) {
    if (newPassword || oldPassword) {
      if (!oldPassword) {
        showToast('Vui lòng nhập Mật khẩu cũ (hiện tại) để xác thực thay đổi!', 'warning');
        document.getElementById('profileOldPassword')?.focus();
        return;
      }
      if (!newPassword) {
        showToast('Vui lòng nhập Mật khẩu mới cần đổi!', 'warning');
        document.getElementById('profileNewPassword')?.focus();
        return;
      }
      if (newPassword.length < 6) {
        showToast('Mật khẩu mới phải có tối thiểu 6 ký tự!', 'error');
        document.getElementById('profileNewPassword')?.focus();
        return;
      }
      if (newPassword === oldPassword) {
        showToast('Mật khẩu mới không được trùng với mật khẩu cũ!', 'warning');
        document.getElementById('profileNewPassword')?.focus();
        return;
      }
      if (!confirmPassword) {
        showToast('Vui lòng nhập xác nhận lại mật khẩu mới!', 'warning');
        document.getElementById('profileConfirmPassword')?.focus();
        return;
      }
      if (newPassword !== confirmPassword) {
        showToast('Mật khẩu xác nhận không khớp! Vui lòng kiểm tra lại.', 'error');
        document.getElementById('profileConfirmPassword')?.focus();
        return;
      }
    }
  } else {
    // Tài khoản OAuth tạo mật khẩu riêng lần đầu
    if (newPassword) {
      if (newPassword.length < 6) {
        showToast('Mật khẩu mới phải có tối thiểu 6 ký tự!', 'error');
        document.getElementById('profileNewPassword')?.focus();
        return;
      }
      if (confirmPassword && newPassword !== confirmPassword) {
        showToast('Mật khẩu xác nhận không khớp! Vui lòng kiểm tra lại.', 'error');
        document.getElementById('profileConfirmPassword')?.focus();
        return;
      }
    }
  }

  const curAddrType = normalizeAddrTypeValue(currentUser.address_type ?? currentUser.addressType);
  const isFirstAddress = !String(currentUser.address || '').trim();
  const infoChanged =
    String(currentUser.fullName || '').trim() !== fullName ||
    String(currentUser.phone || '').trim() !== phone ||
    curAddrType !== addressType ||
    String(currentUser.province_code ?? currentUser.provinceCode ?? '') !== String(addrVal.province_code || '') ||
    String(currentUser.district_code ?? currentUser.districtCode ?? '') !== String(addrVal.district_code || '') ||
    String(currentUser.ward_code ?? currentUser.wardCode ?? '') !== String(addrVal.ward_code || '') ||
    String(currentUser.street_detail ?? currentUser.streetDetail ?? '').trim() !== String(addrVal.street_detail || '').trim() ||
    String(currentUser.address || '').trim() !== String(address || '').trim() ||
    String(currentUser.deliveryNote || '').trim() !== deliveryNote;
  const pwdChanged = Boolean(newPassword);

  if (!isFirstAddress && !infoChanged && !pwdChanged && !currentUser.isProfileIncomplete) {
    showToast('Thông tin hồ sơ chưa có thay đổi mới nào.', 'info');
    return;
  }

  const summaryHtml = buildShippingConfirmSummaryHtml({
    fullName,
    phone,
    address,
    addressType,
    note: deliveryNote,
    passwordChanged: pwdChanged
  });

  await showStoreConfirm({
    title: isFirstAddress
      ? 'Lưu địa chỉ nhận hàng mặc định?'
      : (infoChanged ? 'Cập nhật thông tin nhận hàng?' : 'Cập nhật mật khẩu tài khoản?'),
    message: 'Kiểm tra lại thông tin giao nhận trước khi lưu:',
    type: 'primary',
    extraHtml: summaryHtml,
    confirmText: 'Lưu thay đổi',
    cancelText: 'Chỉnh sửa',
    onConfirm: async () => {
      const btnSave = document.getElementById('btnSaveProfile');
      if (btnSave) {
        btnSave.disabled = true;
        btnSave.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Đang lưu...';
      }

      try {
        const headers = { 'Content-Type': 'application/json' };
        if (currentToken) headers['Authorization'] = `Bearer ${currentToken}`;

        const updateRes = await safeFetch('/api/auth/profile', {
          method: 'PUT',
          headers,
          body: JSON.stringify({
            userId: currentUser.userId || currentUser.id,
            email: currentUser.email,
            fullName,
            phone,
            address,
            address_type: addressType,
            addressType,
            province_code: addrVal.province_code,
            province_name: addrVal.province_name,
            district_code: addrVal.district_code,
            district_name: addrVal.district_name,
            ward_code: addrVal.ward_code,
            ward_name: addrVal.ward_name,
            street_detail: addrVal.street_detail,
            city,
            deliveryNote,
            oldPassword: oldPassword || undefined,
            password: newPassword || undefined,
            newPassword: newPassword || undefined
          })
        });

        if (!updateRes || updateRes.success === false) {
          if (btnSave) {
            btnSave.disabled = false;
            btnSave.innerHTML = '<i class="fa-solid fa-floppy-disk"></i> Lưu thay đổi';
          }
          const errMsg = updateRes?.message || 'Không thể lưu thông tin hồ sơ lên máy chủ. Vui lòng kiểm tra lại!';
          showToast(errMsg, 'error');
          if (updateRes?.message && (updateRes.message.includes('Mật khẩu cũ') || updateRes.message.includes('mật khẩu cũ'))) {
            document.getElementById('profileOldPassword')?.focus();
          }
          throw new Error(errMsg);
        }

        currentUser.fullName = fullName;
        currentUser.phone = phone;
        currentUser.address = address;
        currentUser.addressType = addressType;
        currentUser.address_type = addressType;
        currentUser.isOldAddress = addressType === 'old';
        currentUser.isProfileIncomplete = false;
        currentUser.provinceCode = addrVal.province_code;
        currentUser.province_code = addrVal.province_code;
        currentUser.provinceName = addrVal.province_name;
        currentUser.province_name = addrVal.province_name;
        currentUser.districtCode = addrVal.district_code;
        currentUser.district_code = addrVal.district_code;
        currentUser.districtName = addrVal.district_name;
        currentUser.district_name = addrVal.district_name;
        currentUser.wardCode = addrVal.ward_code;
        currentUser.ward_code = addrVal.ward_code;
        currentUser.wardName = addrVal.ward_name;
        currentUser.ward_name = addrVal.ward_name;
        currentUser.streetDetail = addrVal.street_detail;
        currentUser.street_detail = addrVal.street_detail;
        currentUser.city = city;
        currentUser.deliveryNote = deliveryNote;
        if (newPassword) currentUser.hasPassword = true;

        if (updateRes.user || updateRes.data) {
          const updatedData = updateRes.user || updateRes.data;
          currentUser = Object.assign({}, currentUser, updatedData, { isProfileIncomplete: false });
          delete currentUser.password;
          delete currentUser.PasswordHash;
          delete currentUser.passwordhash;
          if (newPassword) {
            currentUser.hasPassword = true;
            if (currentUser.authProvider === 'google') currentUser.authProvider = 'google+local';
          }
          if (updateRes.token) {
            currentToken = updateRes.token;
            if (api && api.setAuthSession) api.setAuthSession(updateRes.token, currentUser);
          }
        }
      } catch (err) {
        if (btnSave) {
          btnSave.disabled = false;
          btnSave.innerHTML = '<i class="fa-solid fa-floppy-disk"></i> Lưu thay đổi';
        }
        if (!err || !err.message || err.message.includes('Failed to fetch') || err.message.includes('Network')) {
          showToast(err?.message || 'Mất kết nối máy chủ: Thay đổi hồ sơ/mật khẩu chưa được đồng bộ. Vui lòng thử lại khi có mạng!', 'error');
        }
        throw err;
      }

      // Đồng bộ thông tin hồ sơ vào Shared Users & LocalStorage sau khi máy chủ đã xác nhận lưu thành công
      try {
        if (api && typeof api.getSharedUsers === 'function' && typeof api.saveSharedUsers === 'function') {
          const uList = api.getSharedUsers();
          const uItem = uList.find(u => (u.userId == currentUser.userId || u.id == currentUser.id || (u.email && u.email.toLowerCase() === currentUser.email?.toLowerCase())));
          if (uItem) {
            uItem.fullName = fullName;
            uItem.phone = phone;
            uItem.address = address;
            uItem.addressType = addressType;
            uItem.address_type = addressType;
            uItem.provinceCode = addrVal.province_code;
            uItem.provinceName = addrVal.province_name;
            uItem.districtCode = addrVal.district_code;
            uItem.districtName = addrVal.district_name;
            uItem.wardCode = addrVal.ward_code;
            uItem.wardName = addrVal.ward_name;
            uItem.streetDetail = addrVal.street_detail;
            uItem.city = city;
            uItem.deliveryNote = deliveryNote;
            delete uItem.password;
            if (newPassword) {
              uItem.hasPassword = true;
              if (uItem.authProvider === 'google') uItem.authProvider = 'google+local';
            }
            api.saveSharedUsers(uList);
          }
        }
      } catch (_) {}

      try {
        localStorage.setItem('minigt_user', JSON.stringify(currentUser));
      } catch (_) {}

      // Đồng bộ sang Checkout form, VNAddressSelector, và sessionStorage.minigt_checkout_info
      const checkoutName = document.getElementById('checkoutName');
      const checkoutPhone = document.getElementById('checkoutPhone');
      const checkoutEmail = document.getElementById('checkoutEmail');
      const checkoutNote = document.getElementById('checkoutNote');
      const checkoutAddress = document.getElementById('checkoutAddress');
      if (checkoutName) checkoutName.value = fullName;
      if (checkoutPhone) checkoutPhone.value = phone;
      if (checkoutEmail && currentUser.email) checkoutEmail.value = currentUser.email;
      if (checkoutNote) checkoutNote.value = deliveryNote;
      if (checkoutAddress) checkoutAddress.value = address;
      currentCheckoutAddressType = addressType;
      checkoutStep2ConfirmedSnapshot = null;

      try {
        sessionStorage.setItem('minigt_checkout_info', JSON.stringify({
          name: fullName,
          phone,
          email: currentUser.email || '',
          address,
          address_type: addressType,
          addressType,
          province_code: addrVal.province_code,
          province_name: addrVal.province_name,
          district_code: addrVal.district_code,
          district_name: addrVal.district_name,
          ward_code: addrVal.ward_code,
          ward_name: addrVal.ward_name,
          street_detail: addrVal.street_detail,
          note: deliveryNote
        }));
      } catch (_) {}

      if (checkoutVnAddressSelector) {
        checkoutVnAddressSelector.setValue(currentUser);
      }

      if (btnSave) {
        btnSave.disabled = false;
        btnSave.innerHTML = '<i class="fa-solid fa-floppy-disk"></i> Lưu thay đổi';
      }
      updateUserHeaderUI();
      closeModal('userProfileModal');
      showToast('Đã cập nhật thông tin nhận hàng mới thành công', 'success');
    }
  });
}

document.addEventListener('click', () => {
  const menu = document.getElementById('userDropdownMenu');
  if (menu) menu.classList.remove('active');
  isUserNotifPanelOpen = false;
  document.getElementById('userNotifCollapsePanel')?.classList.remove('is-open');
  const btn = document.getElementById('btnToggleUserOrderNotifs');
  if (btn) {
    btn.classList.remove('is-open');
    btn.setAttribute('aria-expanded', 'false');
  }
});

// =====================================================================
// 13. TRUNG TÂM ĐƠN HÀNG CỦA KHÁCH (MY ORDERS) & TRA CỨU VẬN ĐƠN SPX
// =====================================================================
let myOrdersCache = [];
let myOrdersActiveFilter = 'ALL';
let myOrdersSearchKeyword = '';
let customerOrderStateSnapshot = {};
let customerOrderRealtimeTimer = null;
let _customerOrdersLiveHydratedUserKey = null;
window._expandedCustomerOrderCodes = window._expandedCustomerOrderCodes || new Set();

function getSavedCustomerOrderCodes() {
  try {
    const uKey = currentUser ? (currentUser.userId || currentUser.id || currentUser.email) : 'guest';
    const raw = JSON.parse(localStorage.getItem('minigt_my_order_codes_' + uKey) || '[]');
    return Array.isArray(raw) ? raw : [];
  } catch (e) {
    return [];
  }
}

function rememberCustomerOrderCode(code) {
  if (!code) return;
  try {
    const uKey = currentUser ? (currentUser.userId || currentUser.id || currentUser.email) : 'guest';
    const key = 'minigt_my_order_codes_' + uKey;
    const existing = JSON.parse(localStorage.getItem(key) || '[]');
    const next = [code, ...(Array.isArray(existing) ? existing.filter(c => c !== code) : [])].slice(0, 50);
    localStorage.setItem(key, JSON.stringify(next));
  } catch (e) {
    // ignore
  }
}

function openCustomerTrackingModal() {
  window.open('https://spx.vn/vi', '_blank', 'noopener,noreferrer');
}
window.openCustomerTrackingModal = openCustomerTrackingModal;

// Căn giữa thông minh Mega Dropdown và chống tràn viền màn hình (Edge-Safe Centering)
function setupMegaDropdownPositioning() {
  const navDropdownItems = document.querySelectorAll('.header-nav-item.has-dropdown');
  navDropdownItems.forEach(item => {
    const dropdown = item.querySelector('.nav-mega-dropdown');
    if (!dropdown) return;

    const alignDropdown = () => {
      dropdown.style.left = '50%';
      dropdown.style.right = 'auto';
      dropdown.style.transform = 'translateX(-50%) translateY(4px)';

      const rect = dropdown.getBoundingClientRect();
      const pad = 16;
      const vw = window.innerWidth || document.documentElement.clientWidth;

      if (rect.left < pad) {
        const offset = pad - rect.left;
        dropdown.style.left = `calc(50% + ${Math.round(offset)}px)`;
      } else if (rect.right > vw - pad) {
        const offset = rect.right - (vw - pad);
        dropdown.style.left = `calc(50% - ${Math.round(offset)}px)`;
      }
    };

    item.addEventListener('mouseenter', alignDropdown);
    item.addEventListener('focusin', alignDropdown);
  });
}
window.setupMegaDropdownPositioning = setupMegaDropdownPositioning;

function openTrackingModal() {
  const modal = document.getElementById('trackingModal');
  if (modal) {
    modal.classList.add('active');
    setTimeout(() => {
      document.getElementById('trackingInput')?.focus();
    }, 120);
  }
}

function computeOrdersRenderSnapshot(orders) {
  if (!Array.isArray(orders)) return '';
  return orders.map(o => {
    const code = o.OrderCode || o.orderCode || o.code || '';
    const st = o.Status || o.status || '';
    const pst = o.PaymentStatus || o.paymentStatus || '';
    const tk = o.TrackingCode || o.trackingCode || '';
    const tot = Number(o.Total ?? o.total ?? o.TotalAmount ?? o.totalAmount ?? 0);
    const addr = String(o.Address || o.address || '');
    const unread = Number(o.unreadNotificationCount || 0);
    const itemsSig = Array.isArray(o.items)
      ? o.items.map(it => `${it.orderItemId || it.OrderItemId || it.id || it.productId || ''}:${it.quantity ?? it.Quantity ?? 1}`).join(',')
      : '';
    return `${code}:${st}:${pst}:${tk}:${tot}:${addr}:${unread}:[${itemsSig}]`;
  }).join('|');
}

function syncMyOrdersMarkAllReadButton() {
  const btn = document.getElementById('btnMarkAllMyOrdersRead');
  if (!btn) return;
  const cacheUnread = Array.isArray(myOrdersCache)
    ? myOrdersCache.reduce((s, o) => s + Number(o.unreadNotificationCount || 0), 0)
    : 0;
  const totalUnread = Math.max(Number(customerNotificationsState?.unreadCount || 0), cacheUnread);
  btn.style.display = (isCustomerAuthenticated() && totalUnread > 0) ? 'inline-flex' : 'none';
}

function openMyOrdersModal() {
  const modal = document.getElementById('myOrdersModal');
  if (!modal) return;
  modal.classList.add('active');
  if (isCustomerAuthenticated() && typeof fetchCustomerNotificationsFromDb === 'function') {
    fetchCustomerNotificationsFromDb().catch(() => {});
  }
  loadMyOrdersList(false);
}

async function fetchCustomerOrdersUnified(options = {}) {
  const headers = {};
  if (currentToken) headers['Authorization'] = `Bearer ${currentToken}`;

  let url = '/api/orders/my-orders';

  // Phân lập tuyệt đối: Nếu đã đăng nhập tài khoản, chỉ gửi mã đơn của chính tài khoản đó (không bao giờ fallback sang SĐT cũ trong localStorage)
  const savedCodes = getSavedCustomerOrderCodes();
  const queryParams = new URLSearchParams();
  if (savedCodes.length > 0 && !currentUser) queryParams.set('codes', savedCodes.join(','));
  const clientPhone = currentUser
    ? (currentUser.phone || '')
    : (localStorage.getItem('minigt_customer_phone') || localStorage.getItem('minigt_last_phone') || '');
  if (!currentUser && clientPhone) {
    queryParams.set('phone', clientPhone);
  }
  if (queryParams.toString()) url += '?' + queryParams.toString();

  const json = await safeFetch(url, { headers, silent: Boolean(options.silent) });
  const isOfflineMock = Boolean(api && typeof api.isLocalServerOffline === 'function' && api.isLocalServerOffline() && api.isLocalEnvironment && api.isLocalEnvironment());
  const hasLiveServerResponse = Boolean(json && json.success && Array.isArray(json.data) && (!currentUser || !isOfflineMock));
  let apiOrders = (json && json.success && Array.isArray(json.data)) ? json.data : [];

  if (options.requireLiveApi && !hasLiveServerResponse) {
    return null;
  }

  // Lọc bảo vệ cấp 2 phía Client: Tuyệt đối loại bỏ mọi đơn hàng mang UserId của tài khoản khác
  const myUid = currentUser ? Number(currentUser.userId || currentUser.id || 0) : 0;
  const myEmail = currentUser ? String(currentUser.email || '').trim().toLowerCase() : '';
  if (currentUser && Array.isArray(apiOrders)) {
    apiOrders = apiOrders.filter(o => {
      const oUid = Number(o.UserId || o.userId || (o.customer && (o.customer.userId || o.customer.id)) || 0);
      if (oUid > 0 && myUid > 0 && oUid !== myUid) return false;
      return true;
    });
  }

  if (json && json.success && typeof json.totalUnreadNotifications === 'number' && isCustomerAuthenticated()) {
    const serverUnread = Number(json.totalUnreadNotifications || 0);
    if (customerNotificationsState.unreadCount !== serverUnread) {
      customerNotificationsState.unreadCount = serverUnread;
      updateUserHeaderUI();
    }
  }

  // Đồng bộ hàng loạt vào kho chia sẻ local khi ở chế độ offline hoặc guest
  if (hasLiveServerResponse) {
    if (typeof upsertSharedOrdersBatch === 'function') {
      upsertSharedOrdersBatch(apiOrders);
    } else if (typeof upsertSharedOrder === 'function') {
      apiOrders.forEach(o => upsertSharedOrder(o));
    }
  }

  const byCode = new Map();
  apiOrders.forEach(o => {
    const c = o.OrderCode || o.orderCode || o.code;
    if (c) byCode.set(c, o);
  });

  // Khi online & đã đăng nhập: danh sách đơn hàng từ server (orders.userid) là chuẩn duy nhất, không trộn sharedOrders cũ!
  // Chỉ fallback sang sharedOrders khi máy chủ không phản hồi (mạng lỗi / offline).
  if (!hasLiveServerResponse && !(json && json.success && Array.isArray(json.data) && currentUser)) {
    const sharedOrders = typeof getSharedOrdersList === 'function' ? getSharedOrdersList() : [];
    sharedOrders.forEach(o => {
      const c = o.OrderCode || o.orderCode || o.code;
      if (!c || byCode.has(c)) return;

      const oUid = Number(o.UserId || o.userId || (o.customer && (o.customer.userId || o.customer.id)) || 0);
      if (currentUser) {
        if (oUid > 0 && myUid > 0) {
          if (oUid === myUid) byCode.set(c, o);
          return;
        }
        const oEmail = String(o.Email || o.email || (o.customer && o.customer.email) || '').trim().toLowerCase();
        const matchUser = Boolean(!oUid && ((oEmail && myEmail && oEmail === myEmail) || savedCodes.includes(c)));
        if (matchUser) {
          byCode.set(c, o);
        }
      } else {
        if (oUid > 0 && !savedCodes.includes(c)) return;
        const oPhone = String(o.Phone || o.phone || (o.customer && o.customer.phone) || '').replace(/\D/g, '');
        const cleanClientPhone = clientPhone.replace(/\D/g, '');
        if (savedCodes.includes(c) || (!oUid && cleanClientPhone && oPhone && cleanClientPhone === oPhone)) {
          byCode.set(c, o);
        }
      }
    });
  }

  const merged = Array.from(byCode.values()).sort((a, b) => {
    const da = new Date(a.CreatedAt || a.createdAt || 0).getTime();
    const db = new Date(b.CreatedAt || b.createdAt || 0).getTime();
    return db - da;
  });

  myOrdersCache = merged;
  if (typeof syncCustomerUnreadCountsOntoOrdersCache === 'function' && (customerNotificationsState.notifications || []).length > 0) {
    // Only fill missing unreadNotificationCount if server didn't already attach it
    myOrdersCache.forEach(o => {
      if (o.unreadNotificationCount === undefined) {
        const c = String(o.OrderCode || o.orderCode || o.code || '').toUpperCase();
        o.unreadNotificationCount = Number(customerNotificationsState.unreadByOrderCode?.[c] || 0);
        o.hasUnreadUpdate = o.unreadNotificationCount > 0;
      }
    });
  }

  // Với các đơn hàng lần đầu được nạp (hydration khi mở web hoặc khi đăng nhập):
  // Chỉ đánh dấu đã hydrate đầy đủ khi nhận phản hồi live từ Server (tránh dùng cache offline làm lệch snapshot)
  const curHydrateKey = currentUser ? `u:${currentUser.userId || currentUser.id || currentUser.email}` : 'guest';
  if (hasLiveServerResponse) {
    _customerOrdersLiveHydratedUserKey = curHydrateKey;
  }
  merged.forEach(o => {
    const c = o.OrderCode || o.orderCode || o.code;
    if (!c) return;
    if (!customerOrderStateSnapshot[c] || options.isInitialHydration) {
      acknowledgeExistingOrderStateSilently(o);
    }
  });

  return merged;
}

async function loadMyOrdersList(silent = false) {
  const container = document.getElementById('myOrdersModalContent');
  if (!container) return;

  const hasInstantCache = Array.isArray(myOrdersCache) && myOrdersCache.length > 0;
  if (hasInstantCache && !container.querySelector('#myOrdersCardsList')) {
    window._lastMyOrdersRenderSnapshot = computeOrdersRenderSnapshot(myOrdersCache);
    renderMyOrdersCenterUI(container);
  } else if (!silent && !hasInstantCache) {
    container.innerHTML = `
      <div style="text-align:center; padding:2rem; color:#64748b;">
        <i class="fa-solid fa-circle-notch fa-spin" style="font-size:24px; color:var(--color-primary); margin-bottom:8px;"></i>
        <p style="font-size:13px; font-weight:600;">Đang đồng bộ danh sách đơn hàng & mã vận đơn SPX Express...</p>
      </div>
    `;
  }

  try {
    const orders = await fetchCustomerOrdersUnified();
    myOrdersCache = orders;
    const newSnapshot = computeOrdersRenderSnapshot(orders);
    if (!hasInstantCache || !container.querySelector('#myOrdersCardsList') || newSnapshot !== window._lastMyOrdersRenderSnapshot) {
      window._lastMyOrdersRenderSnapshot = newSnapshot;
      renderMyOrdersCenterUI(container);
    } else {
      syncMyOrdersMarkAllReadButton();
      if (typeof restoreOpenCustomerQrPanels === 'function') {
        restoreOpenCustomerQrPanels();
      }
    }
  } catch (err) {
    if (!hasInstantCache) {
      container.innerHTML = `
        <div style="text-align:center; padding:1.5rem; color:#dc2626;">
          <p>Lỗi tải đơn hàng: ${escapeHtml(err.message)}</p>
          <button class="btn btn-sm btn-outline" style="margin-top:8px;" onclick="loadMyOrdersList()">Thử lại</button>
        </div>
      `;
    }
  }
}

function setMyOrdersFilter(filterKey) {
  myOrdersActiveFilter = filterKey;
  const container = document.getElementById('myOrdersModalContent');
  if (container) renderMyOrdersCenterUI(container);
}

function handleMyOrdersSearchInput(val) {
  myOrdersSearchKeyword = String(val || '').trim();
  const listEl = document.getElementById('myOrdersCardsList');
  if (listEl) {
    const filtered = getFilteredMyOrders();
    listEl.innerHTML = filtered.length > 0
      ? filtered.map(ord => buildUnifiedCustomerOrderCardHTML(ord)).join('')
      : `<div style="text-align:center; padding:2rem; background:#f8fafc; border-radius:12px; border:1px dashed #cbd5e1; color:#64748b;">Không tìm thấy đơn hàng nào khớp với bộ lọc hiện tại.</div>`;
    if (typeof restoreOpenCustomerQrPanels === 'function') restoreOpenCustomerQrPanels();
  }
}

function getFilteredMyOrders() {
  return myOrdersCache.filter(ord => {
    const status = String(ord.Status || ord.status || 'PENDING').toUpperCase();
    const tracking = String(ord.TrackingCode || ord.trackingCode || '').trim();

    if (myOrdersActiveFilter && myOrdersActiveFilter !== 'ALL') {
      if (status !== myOrdersActiveFilter) return false;
    }

    if (myOrdersSearchKeyword) {
      const kw = myOrdersSearchKeyword.toLowerCase();
      const code = String(ord.OrderCode || ord.orderCode || ord.code || '').toLowerCase();
      const spx = tracking.toLowerCase();
      const phone = String(ord.Phone || ord.customer?.phone || '').toLowerCase();
      const itemNames = Array.isArray(ord.items)
        ? ord.items.map(i => String(i.ProductName || i.name || '').toLowerCase()).join(' ')
        : '';
      if (!code.includes(kw) && !spx.includes(kw) && !phone.includes(kw) && !itemNames.includes(kw)) {
        return false;
      }
    }
    return true;
  });
}

function toggleCustomerOrderDetail(orderCode) {
  const cleanCode = String(orderCode || '').trim();
  if (!cleanCode) return;
  window._expandedCustomerOrderCodes = window._expandedCustomerOrderCodes || new Set();
  const isNowOpen = !window._expandedCustomerOrderCodes.has(cleanCode);
  if (isNowOpen) window._expandedCustomerOrderCodes.add(cleanCode);
  else window._expandedCustomerOrderCodes.delete(cleanCode);

  const drawer = document.getElementById(`orderDetailDrawer_${cleanCode}`);
  const btn = document.getElementById(`btnToggleOrderDetail_${cleanCode}`);
  const isEn = typeof currentSiteLang !== 'undefined' && currentSiteLang === 'en';
  if (drawer) {
    drawer.style.display = isNowOpen ? 'block' : 'none';
    drawer.classList.toggle('is-expanded', isNowOpen);
  }
  if (btn) {
    btn.classList.toggle('is-expanded', isNowOpen);
    btn.setAttribute('aria-expanded', isNowOpen ? 'true' : 'false');
    btn.innerHTML = isNowOpen
      ? `<i class="fa-solid fa-chevron-up"></i> ${isEn ? 'Collapse' : 'Thu gọn'}`
      : `<i class="fa-solid fa-chevron-down"></i> ${isEn ? 'View details' : 'Xem chi tiết'}`;
  }
  if (isNowOpen) {
    const ord = typeof findOrderInCustomerMemory === 'function' ? findOrderInCustomerMemory(cleanCode) : null;
    if (ord && Number(ord.unreadNotificationCount || 0) > 0 && typeof markCustomerOrderNotificationsRead === 'function') {
      markCustomerOrderNotificationsRead(ord.orderId || ord.id || 0, cleanCode);
    }
  }
}
window.toggleCustomerOrderDetail = toggleCustomerOrderDetail;

function renderMyOrdersCenterUI(container) {
  syncMyOrdersMarkAllReadButton();
  if (!myOrdersCache || myOrdersCache.length === 0) {
    container.innerHTML = `
      <div style="text-align:center; padding:2.5rem 1.5rem; background:#f8fafc; border-radius:14px; border:1px dashed #cbd5e1;">
        <div style="font-size:42px; margin-bottom:10px; color:#94a3b8;"><i class="fa-solid fa-box-open"></i></div>
        <h4 style="font-size:16px; color:var(--color-navy); margin-bottom:6px; font-weight:800;">Chưa Có Đơn Hàng Nào Trên Thiết Bị Này</h4>
        <p style="font-size:13px; color:#64748b; margin-bottom:16px; max-width:520px; margin-inline:auto; line-height:1.5;">
          Bạn có thể đặt mua mô hình ngay trên trang chủ, hoặc nhập <strong>Số điện thoại / Mã đơn hàng</strong> bên dưới để đồng bộ tất cả đơn hàng đã đặt.
        </p>
        <div style="display:flex; gap:8px; max-width:420px; margin:0 auto 14px;">
          <input type="text" id="quickSyncPhoneOrCode" class="form-input" placeholder="Nhập số điện thoại hoặc mã đơn MGT-..." style="flex:1;">
          <button type="button" class="btn btn-primary btn-sm" onclick="syncCustomerOrderByQuery()">
            <i class="fa-solid fa-rotate"></i> Đồng bộ đơn
          </button>
        </div>
        <div style="display:flex; justify-content:center; gap:10px; flex-wrap:wrap;">
          <button class="btn btn-outline btn-sm" onclick="closeModal('myOrdersModal'); scrollToSection('catalog');">
            <i class="fa-solid fa-car-side" style="margin-right:5px;"></i> Khám phá Catalogue 1:64
          </button>
          ${!currentUser ? `
            <button class="btn btn-outline btn-sm" onclick="closeModal('myOrdersModal'); openAuthModal('login');">
              <i class="fa-solid fa-user-check" style="margin-right:5px;"></i> Đăng nhập tài khoản
            </button>
          ` : ''}
        </div>
      </div>
    `;
    return;
  }

  const totalOrders = myOrdersCache.length;
  const countByStatus = {
    PENDING: myOrdersCache.filter(o => String(o.Status || o.status || 'PENDING').toUpperCase() === 'PENDING').length,
    CONFIRMED: myOrdersCache.filter(o => String(o.Status || o.status || '').toUpperCase() === 'CONFIRMED').length,
    PREPARING: myOrdersCache.filter(o => String(o.Status || o.status || '').toUpperCase() === 'PREPARING').length,
    SHIPPING: myOrdersCache.filter(o => String(o.Status || o.status || '').toUpperCase() === 'SHIPPING').length,
    DELIVERED: myOrdersCache.filter(o => String(o.Status || o.status || '').toUpperCase() === 'DELIVERED').length,
    CANCELLED: myOrdersCache.filter(o => String(o.Status || o.status || '').toUpperCase() === 'CANCELLED').length
  };

  const filteredOrders = getFilteredMyOrders();
  const isEn = typeof currentSiteLang !== 'undefined' && currentSiteLang === 'en';
  const cacheUnreadCount = myOrdersCache.reduce((s, o) => s + Number(o.unreadNotificationCount || 0), 0);
  const totalUnreadNotifs = Math.max(Number(customerNotificationsState?.unreadCount || 0), cacheUnreadCount);

  const tabs = [
    { key: 'ALL', label: isEn ? `All (${totalOrders})` : `Tất cả (${totalOrders})`, icon: 'fa-layer-group' },
    { key: 'PENDING', label: isEn ? `Pending (${countByStatus.PENDING})` : `Chờ xác nhận (${countByStatus.PENDING})`, icon: 'fa-hourglass-half' },
    { key: 'CONFIRMED', label: isEn ? `Confirmed (${countByStatus.CONFIRMED})` : `Đã xác nhận (${countByStatus.CONFIRMED})`, icon: 'fa-circle-check' },
    { key: 'PREPARING', label: isEn ? `Preparing (${countByStatus.PREPARING})` : `Đang đóng gói (${countByStatus.PREPARING})`, icon: 'fa-box-open' },
    { key: 'SHIPPING', label: isEn ? `Shipping (${countByStatus.SHIPPING})` : `Đang giao hàng (${countByStatus.SHIPPING})`, icon: 'fa-truck-fast' },
    { key: 'DELIVERED', label: isEn ? `Delivered (${countByStatus.DELIVERED})` : `Đã giao hàng (${countByStatus.DELIVERED})`, icon: 'fa-award' },
    { key: 'CANCELLED', label: isEn ? `Cancelled (${countByStatus.CANCELLED})` : `Đã hủy (${countByStatus.CANCELLED})`, icon: 'fa-ban' }
  ];

  container.innerHTML = `
    ${totalUnreadNotifs > 0 && isCustomerAuthenticated() ? `
      <div class="my-orders-unread-banner">
        <div style="display:flex; align-items:center; gap:8px;">
          <i class="fa-solid fa-bell" style="color:#e10600;"></i>
          <span>${isEn ? `You have ${totalUnreadNotifs} unread order updates` : `Bạn có ${totalUnreadNotifs} cập nhật đơn hàng chưa đọc`}</span>
        </div>
        <button type="button" class="btn btn-sm btn-outline" style="color:#e10600; border-color:#fecaca; background:#fff; font-weight:700;" onclick="markAllCustomerNotificationsRead()">
          <i class="fa-solid fa-check-double"></i> ${isEn ? 'Mark all as read' : 'Đánh dấu tất cả đã đọc'}
        </button>
      </div>
    ` : ''}

    <!-- Bộ lọc 7 trạng thái đồng bộ với Admin + Tìm kiếm gọn gàng -->
    <div class="my-orders-toolbar">
      <div class="my-orders-tabs" role="tablist" aria-label="Lọc trạng thái đơn hàng">
        ${tabs.map(t => `
          <button type="button"
            class="my-orders-tab-pill ${myOrdersActiveFilter === t.key ? 'is-active' : ''}"
            data-status-filter="${t.key}"
            onclick="setMyOrdersFilter('${t.key}')">
            <i class="fa-solid ${t.icon}"></i> <span>${t.label}</span>
          </button>
        `).join('')}
      </div>
      <div class="my-orders-search-row">
        <input type="text" id="myOrdersSearchInput" class="form-input my-orders-search-input" value="${escapeHtml(myOrdersSearchKeyword)}"
          oninput="handleMyOrdersSearchInput(this.value)"
          placeholder="${isEn ? 'Search order code, SPX, model...' : 'Tìm mã đơn, mã SPX, tên xe...'}">
        <button type="button" class="btn btn-outline btn-sm" onclick="loadMyOrdersList()" title="${isEn ? 'Sync latest' : 'Đồng bộ mới nhất từ Admin'}" style="padding:6px 10px; white-space:nowrap;">
          <i class="fa-solid fa-rotate"></i> ${isEn ? 'Refresh' : 'Làm mới'}
        </button>
      </div>
    </div>

    <!-- Danh sách đơn hàng tóm tắt (bấm Xem chi tiết để mở đầy đủ) -->
    <div id="myOrdersCardsList">
      ${filteredOrders.length > 0
        ? filteredOrders.map(ord => buildUnifiedCustomerOrderCardHTML(ord)).join('')
        : `<div class="my-orders-empty-filter">${isEn ? 'No orders found in this tab.' : 'Không có đơn hàng nào trong mục này.'}</div>`
      }
    </div>
  `;
  startUnpaidOrderCountdownTicker();
  if (typeof restoreOpenCustomerQrPanels === 'function') {
    restoreOpenCustomerQrPanels();
  }
}

async function syncCustomerOrderByQuery() {
  const input = document.getElementById('quickSyncPhoneOrCode');
  const q = input ? input.value.trim() : '';
  if (!q) {
    showToast('Vui lòng nhập Số điện thoại hoặc Mã đơn hàng!', 'error');
    return;
  }
  try {
    const json = await safeFetch(`/api/orders/track/${encodeURIComponent(q)}`);
    if (json.success && Array.isArray(json.data) && json.data.length > 0) {
      json.data.forEach(o => {
        const c = o.OrderCode || o.orderCode || o.code;
        rememberCustomerOrderCode(c);
        if (typeof upsertSharedOrder === 'function') upsertSharedOrder(o);
      });
      if (/^0\d{8,10}$/.test(q)) {
        localStorage.setItem('minigt_last_phone', q);
      }
      showToast(`Đã đồng bộ ${json.data.length} đơn hàng thành công!`, 'success');
      loadMyOrdersList();
    } else {
      showToast('Không tìm thấy đơn hàng nào với thông tin vừa nhập.', 'error');
    }
  } catch (err) {
    showToast('Lỗi đồng bộ đơn hàng: ' + err.message, 'error');
  }
}

let unpaidOrderCountdownInterval = null;
function startUnpaidOrderCountdownTicker() {
  if (unpaidOrderCountdownInterval) return;
  unpaidOrderCountdownInterval = setInterval(() => {
    const banners = document.querySelectorAll('.order-unpaid-timer-banner');
    if (!banners.length) return;
    const now = Date.now();
    banners.forEach(b => {
      const expires = Number(b.dataset.expires || 0);
      const clock = b.querySelector('.unpaid-countdown-clock');
      if (!expires || !clock) return;
      const remSeconds = Math.max(0, Math.floor((expires - now) / 1000));
      if (remSeconds > 0) {
        const m = String(Math.floor(remSeconds / 60)).padStart(2, '0');
        const s = String(remSeconds % 60).padStart(2, '0');
        clock.textContent = `${m}:${s}`;
      } else {
        clock.textContent = '00:00';
        b.style.background = '#fee2e2';
        b.style.borderColor = '#f87171';
        const txt = b.querySelector('span');
        if (txt) txt.textContent = 'Đã hết hạn 5 phút. Hệ thống tự động hủy đơn do chưa thanh toán.';
        if (!b.dataset.triggeredExpired) {
          b.dataset.triggeredExpired = 'true';
          setTimeout(() => {
            if (typeof fetchCustomerOrdersUnified === 'function') {
              fetchCustomerOrdersUnified().then(() => {
                const container = document.getElementById('myOrdersModalContent');
                if (container && document.getElementById('myOrdersModal')?.classList.contains('active')) {
                  renderMyOrdersCenterUI(container);
                }
              });
            }
          }, 1500);
        }
      }
    });
  }, 1000);
}

function buildUnifiedCustomerOrderCardHTML(ord) {
  const orderCode = ord.OrderCode || ord.orderCode || ord.code || '';
  const ordStatus = String(ord.Status || ord.status || 'PENDING').toUpperCase();
  const payStatus = String(ord.PaymentStatus || ord.paymentStatus || 'UNPAID').toUpperCase();
  const payMethod = String(ord.PaymentMethod || ord.paymentMethod || 'DEPOSIT').toUpperCase();
  const trackingCode = String(ord.TrackingCode || ord.trackingCode || '').trim();
  const isPaid = payStatus === 'PAID';
  const isPartiallyPaid = payStatus === 'PARTIALLY_PAID';
  const isApproved = Boolean(ord.isApproved) || ['CONFIRMED', 'PREPARING', 'SHIPPING', 'DELIVERED'].includes(ordStatus) || Boolean(trackingCode);

  const fin = computeCustomerOrderFinancials(ord);
  const isDeposit = fin.isPartialDeposit;
  const isCOD = fin.isCOD;
  const isTransfer = fin.isFullTransfer;

  const subtotal = fin.subtotal;
  const shippingFee = fin.shippingFee;
  const total = fin.total;
  const depositAmount = fin.depositAmount;
  const codToCollect = fin.payableOnDelivery;

  const fullName = ord.FullName || ord.customer?.fullName || 'Khách hàng';
  const phone = ord.Phone || ord.customer?.phone || '';
  const address = ord.Address || ord.customer?.address || '';
  const note = ord.Note || ord.note || '';

  const wasPreOrder = Boolean(ord.wasPreOrder || ord.hasPreOrder || ord.HasPreOrder);
  const isStockArrived = Boolean(ord.isStockArrived || ord.preOrderNotified || ord.PreOrderNotified) || (wasPreOrder && ['PREPARING', 'SHIPPING', 'DELIVERED'].includes(ordStatus));
  const isWaitingPreOrder = wasPreOrder && !isStockArrived;
  const isEnCard = typeof currentSiteLang !== 'undefined' && currentSiteLang === 'en';

  const isExpanded = Boolean(window._expandedCustomerOrderCodes && window._expandedCustomerOrderCodes.has(orderCode));

  let activeStep = 1;
  if (ordStatus === 'CONFIRMED') activeStep = 2;
  else if (ordStatus === 'PREPARING') activeStep = 3;
  else if (ordStatus === 'SHIPPING' || (trackingCode && ordStatus !== 'DELIVERED')) activeStep = 4;
  else if (ordStatus === 'DELIVERED') activeStep = 5;

  const progressSteps = wasPreOrder ? [
    { step: 1, label: isPartiallyPaid || isPaid ? 'Đã cọc Pre-Order' : 'Đặt cọc xe', icon: 'fa-hand-holding-dollar' },
    { step: 2, label: isStockArrived ? 'Xe đã về kho' : 'Chờ xe về kho', icon: isStockArrived ? 'fa-warehouse' : 'fa-hourglass-half' },
    { step: 3, label: 'Bọc xốp hộp', icon: 'fa-box-open' },
    { step: 4, label: 'Đang giao SPX', icon: 'fa-truck-fast' },
    { step: 5, label: 'Đã nhận xe', icon: 'fa-circle-check' }
  ] : [
    { step: 1, label: 'Đặt đơn', icon: 'fa-file-invoice' },
    { step: 2, label: 'Admin đã duyệt', icon: 'fa-user-check' },
    { step: 3, label: 'Bọc xốp hộp', icon: 'fa-box-open' },
    { step: 4, label: 'Đã có mã SPX', icon: 'fa-truck-fast' },
    { step: 5, label: 'Đã nhận xe', icon: 'fa-circle-check' }
  ];

  let payStatusBadge = '';
  if (isCOD) {
    payStatusBadge = `<span class="order-badge-pill is-cod">${isPaid ? 'Đã thu COD' : 'Thanh toán COD'}</span>`;
  } else if (isPaid) {
    payStatusBadge = `<span class="order-badge-pill is-paid">Đã thanh toán 100%</span>`;
  } else if (isPartiallyPaid) {
    payStatusBadge = `<span class="order-badge-pill is-paid">Đã cọc ${formatVND(depositAmount)}</span>`;
  } else if (payMethod === 'VIETQR_PAYOS' || payMethod === 'PAYOS') {
    payStatusBadge = `<span class="order-badge-pill is-pending-pay">Chờ thanh toán VietQR</span>`;
  } else {
    payStatusBadge = `<span class="order-badge-pill is-pending-pay">${isDeposit ? 'Chờ duyệt cọc MB Bank' : 'Chờ duyệt chuyển khoản'}</span>`;
  }

  let statusBadgeHTML = `<span class="order-status-pill status-pending"><i class="fa-regular fa-clock"></i> Chờ xác nhận</span>`;
  if (ordStatus === 'CONFIRMED') {
    if (isWaitingPreOrder) {
      statusBadgeHTML = `<span class="order-status-pill status-preorder"><i class="fa-solid fa-clock"></i> Đã cọc Pre-Order</span>`;
    } else if (isStockArrived) {
      statusBadgeHTML = `<span class="order-status-pill status-confirmed"><i class="fa-solid fa-boxes-stacked"></i> Hàng đã về kho</span>`;
    } else {
      statusBadgeHTML = `<span class="order-status-pill status-confirmed"><i class="fa-solid fa-check"></i> Đã xác nhận</span>`;
    }
  } else if (ordStatus === 'PREPARING') {
    statusBadgeHTML = `<span class="order-status-pill status-preparing"><i class="fa-solid fa-box"></i> Đang đóng gói</span>`;
  } else if (ordStatus === 'SHIPPING' || (trackingCode && ordStatus !== 'DELIVERED' && ordStatus !== 'CANCELLED')) {
    statusBadgeHTML = `<span class="order-status-pill status-shipping"><i class="fa-solid fa-truck-fast"></i> Đang giao hàng</span>`;
  } else if (ordStatus === 'DELIVERED') {
    statusBadgeHTML = `<span class="order-status-pill status-delivered"><i class="fa-solid fa-circle-check"></i> Đã giao hàng</span>`;
  } else if (ordStatus === 'CANCELLED') {
    statusBadgeHTML = `<span class="order-status-pill status-cancelled"><i class="fa-solid fa-xmark"></i> Đã hủy</span>`;
  }

  const canEditShipping = ['PENDING', 'CONFIRMED', 'PREPARING'].includes(ordStatus) && !trackingCode;
  const canConfirmReceived = ordStatus === 'SHIPPING';
  const canCancel = ordStatus === 'PENDING' && !trackingCode;
  const needsQrTransfer = !isPaid && !isPartiallyPaid && !isCOD && ordStatus !== 'CANCELLED';

  const orderIdNum = Number(ord.OrderId || ord.orderId || ord.id || 0);
  const currentUid = Number(currentUser?.userId || currentUser?.id || 0);
  const orderUid = Number(ord.userId || ord.UserId || (ord.customer && (ord.customer.userId || ord.customer.id)) || 0);
  const canEditQty = Boolean(
    isCustomerAuthenticated() &&
    !ord.piiMasked &&
    ordStatus === 'PENDING' &&
    payStatus === 'UNPAID' &&
    !ord.preOrderNotified &&
    currentUid > 0 &&
    orderUid === currentUid
  );
  const unreadNotifCount = Number(
    ord.unreadNotificationCount ??
    customerNotificationsState?.unreadByOrderCode?.[String(orderCode).toUpperCase()] ??
    0
  );
  const hasUnread = unreadNotifCount > 0 && isCustomerAuthenticated();

  // Tính danh sách sản phẩm gọn + giá trước giảm vs giá đã giảm
  const itemsList = Array.isArray(ord.items) ? ord.items : [];
  let computedOrigItemsSum = 0;
  let computedSaleItemsSum = 0;

  const compactItemsHtml = itemsList.length > 0 ? itemsList.map(it => {
    const pack = String(it.PackagingOption || it.packagingOption || it.PackType || it.packType || 'box').toLowerCase();
    const pid = it.productId || it.ProductId || it.id;
    let pName = it.ProductName || it.productName || it.name || it.Name || '';
    let pImg = it.productImage || it.ImageUrl || it.imageUrl || it.image || '';
    const matched = pid
      ? (allProducts && allProducts.length ? allProducts : FALLBACK_PRODUCTS).find(p => (p.ProductId || p.id) == pid)
      : null;
    if (matched) {
      if (!pName || pName === 'Mô hình 1:64') pName = matched.Name || matched.name;
      if (!pImg || pImg.includes('hero-banner')) pImg = matched.ImageUrl || matched.image;
    }
    if (!pName) pName = 'Mô hình MINI GT 1:64';
    if (!pImg) pImg = 'image/hero-banner.jpg';

    const unitPrice = Number(it.UnitPrice ?? it.unitPrice ?? it.price ?? 0);
    const qty = Math.max(1, Number(it.Quantity ?? it.quantity ?? 1));
    let origUnit = Number(it.originalUnitPrice ?? it.OriginalUnitPrice ?? 0);
    if (origUnit <= unitPrice && matched && typeof getProductBoxCardPricing === 'function') {
      const pr = getProductBoxCardPricing(matched);
      const catalogBase = pack === 'card' ? Number(pr.priceCard || 0) : Number(pr.priceBox || 0);
      if (catalogBase > unitPrice) origUnit = catalogBase;
    }
    if (origUnit <= unitPrice) origUnit = unitPrice;

    computedOrigItemsSum += origUnit * qty;
    computedSaleItemsSum += unitPrice * qty;

    const orderItemId = Number(it.OrderItemId || it.orderItemId || it.id || 0);
    const itemStatus = String(it.PackagingOption || it.packagingOption || it.status || it.Status || '').toLowerCase();
    const isItemPre = itemStatus.includes('pre') || String(it.OrderType || it.orderType || '').toUpperCase() === 'PRE_ORDER' || wasPreOrder;
    const itemPreStatusBadge = isItemPre
      ? (isStockArrived
          ? `<span class="order-item-tag is-arrived">Đã về kho</span>`
          : `<span class="order-item-tag is-preorder">Pre-Order</span>`)
      : '';

    const qtyControlsHtml = (canEditQty && orderItemId > 0) ? `
      <div class="order-item-qty-ctrl" data-order-code="${escapeHtml(orderCode)}" data-item-id="${orderItemId}">
        <button type="button" class="order-qty-btn" ${qty <= 1 ? 'disabled' : ''} onclick="event.stopPropagation(); updateCustomerOrderItemQty('${escapeHtml(orderCode)}', ${orderItemId}, ${qty - 1}, this)" title="Giảm số lượng">−</button>
        <span class="order-qty-val">x${qty}</span>
        <button type="button" class="order-qty-btn" ${(isItemPre && qty >= 5) || qty >= 99 ? 'disabled' : ''} onclick="event.stopPropagation(); updateCustomerOrderItemQty('${escapeHtml(orderCode)}', ${orderItemId}, ${qty + 1}, this)" title="Tăng số lượng">+</button>
      </div>
    ` : `<span class="order-compact-qty">x${qty}</span>`;

    const hasUnitDiscount = origUnit > unitPrice;
    const lineOrigTotal = origUnit * qty;
    const lineSaleTotal = unitPrice * qty;

    return `
      <div class="order-compact-item-row">
        <img src="${escapeHtml(resolveStorefrontImageUrl(pImg))}" onerror="this.onerror=null; this.src='image/hero-banner.jpg';" class="order-compact-thumb" alt="">
        <div class="order-compact-item-info">
          <div class="order-compact-item-name" title="${escapeHtml(pName)}">${escapeHtml(pName)}</div>
          <div class="order-compact-item-meta">
            <span class="pack-badge ${pack === 'card' ? 'pack-card' : 'pack-box'}">${pack === 'card' ? 'Card' : 'Box'}</span>
            ${itemPreStatusBadge}
            ${qtyControlsHtml}
            <span class="order-compact-unit-prices">
              ${hasUnitDiscount ? `<del class="order-price-original">${formatVND(origUnit)}</del>` : ''}
              <span class="order-price-discounted">${formatVND(unitPrice)}</span>
            </span>
          </div>
        </div>
        <div class="order-compact-line-total">
          ${hasUnitDiscount ? `<del class="order-price-original">${formatVND(lineOrigTotal)}</del>` : ''}
          <strong>${formatVND(lineSaleTotal)}</strong>
        </div>
      </div>
    `;
  }).join('') : `<div style="font-size:12px; color:#64748b; padding:6px 0;">Đơn hàng tiêu chuẩn Săn Xe Biên Hòa</div>`;

  const origGoodsWithExtras = Math.max(
    computedOrigItemsSum + fin.protectorFee,
    subtotal + fin.protectorFee
  );
  const hasAnyPriceReduction = origGoodsWithExtras > fin.productPayable;
  const totalSavedAmount = Math.max(0, origGoodsWithExtras - fin.productPayable);

  return `
    <div id="custOrderCard_${escapeHtml(orderCode)}" class="customer-order-card ${hasUnread ? 'has-unread-notif' : ''}" data-order-code="${escapeHtml(orderCode)}">
      <!-- Header gọn của đơn hàng -->
      <div class="order-compact-header" ${hasUnread ? `onclick="if(!event.target.closest('button')) markCustomerOrderNotificationsRead(${orderIdNum}, '${escapeHtml(orderCode)}')"` : ''}>
        <div class="order-compact-header-left">
          <span class="order-code-chip">#${escapeHtml(orderCode)}</span>
          <button type="button" class="btn-copy-mini" onclick="copyToClipboard('${escapeHtml(orderCode)}', 'Đã sao chép mã đơn #${escapeHtml(orderCode)}')" title="Sao chép mã đơn">
            <i class="fa-regular fa-copy"></i>
          </button>
          ${trackingCode && ordStatus !== 'CANCELLED' ? `
            <span class="order-spx-mini-chip" title="Mã vận đơn SPX">SPX: ${escapeHtml(trackingCode)}</span>
          ` : ''}
          ${hasUnread ? `
            <span class="order-unread-pill" onclick="markCustomerOrderNotificationsRead(${orderIdNum}, '${escapeHtml(orderCode)}')" title="${isEnCard ? 'Click to mark as read' : 'Bấm để đánh dấu đã đọc'}">
              <span class="unread-dot"></span> ${isEnCard ? `New (${unreadNotifCount})` : `Mới (${unreadNotifCount})`}
            </span>
          ` : ''}
          <span class="order-compact-date">${ord.CreatedAt || ord.createdAt ? new Date(ord.CreatedAt || ord.createdAt).toLocaleString('vi-VN') : 'Vừa đặt'}</span>
        </div>
        <div class="order-compact-header-right">
          ${payStatusBadge}
          ${statusBadgeHTML}
        </div>
      </div>

      ${(ordStatus === 'PENDING' && !isPaid && !isPartiallyPaid && !isCOD) ? (() => {
        if (ord.hasReportedTransfer) {
          return `
            <div class="order-compact-alert is-info">
              <span><i class="fa-solid fa-circle-check"></i> Đã gửi báo chuyển khoản. Admin đang đối soát giữ đơn an toàn.</span>
              <button type="button" class="btn btn-sm" style="background:#16a34a; color:#fff; border:none; padding:4px 10px; font-size:11px; border-radius:6px; font-weight:700;" onclick="triggerInstantPayOSCheck('${escapeHtml(orderCode)}')">
                <i class="fa-solid fa-arrows-rotate"></i> Kiểm tra
              </button>
            </div>
          `;
        }
        const orderCreatedAt = new Date(ord.CreatedAt || ord.createdAt || Date.now()).getTime();
        const expiresAt = orderCreatedAt + 5 * 60 * 1000;
        return `
          <div class="order-unpaid-timer-banner order-compact-alert is-warn" data-expires="${expiresAt}" data-order="${escapeHtml(orderCode)}">
            <span><i class="fa-solid fa-clock-rotate-left"></i> Giữ hàng 5 phút — vui lòng hoàn tất thanh toán</span>
            <span class="unpaid-countdown-clock">05:00</span>
          </div>
        `;
      })() : ''}

      <!-- Danh sách sản phẩm tóm tắt (Giá trước giảm / Giá đã giảm) -->
      <div class="order-compact-items">
        ${compactItemsHtml}
      </div>

      <!-- Thanh tổng hợp tài chính gọn gàng -->
      <div class="order-compact-summary-bar">
        <div class="order-compact-summary-metrics">
          ${hasAnyPriceReduction ? `
            <div class="order-summary-metric">
              <span class="metric-label">${isEnCard ? 'Original' : 'Trước giảm'}</span>
              <del class="order-price-original">${formatVND(origGoodsWithExtras)}</del>
            </div>
          ` : ''}
          <div class="order-summary-metric">
            <span class="metric-label">${hasAnyPriceReduction ? (isEnCard ? 'After discount' : 'Sau giảm') : (isEnCard ? 'Items total' : 'Tiền hàng')}</span>
            <span class="metric-val">${formatVND(fin.productPayable)}</span>
          </div>
          <div class="order-summary-metric">
            <span class="metric-label">${isEnCard ? 'SPX Ship' : 'Phí ship SPX'}</span>
            <span class="metric-val">${shippingFee > 0 ? formatVND(shippingFee) : '0đ'}</span>
          </div>
          ${totalSavedAmount > 0 ? `
            <div class="order-summary-metric is-saved">
              <span class="metric-label">${isEnCard ? 'Saved' : 'Tiết kiệm'}</span>
              <span class="metric-val">-${formatVND(totalSavedAmount)}</span>
            </div>
          ` : ''}
        </div>
        <div class="order-compact-grand-total">
          <span class="grand-label">${isEnCard ? 'Total payable (incl. ship)' : 'Tổng thanh toán (gồm ship)'}</span>
          <strong class="grand-val">${formatVND(total)}</strong>
        </div>
      </div>

      <!-- Thanh nút bấm chính (gọn, bật Xem chi tiết để mở toàn bộ) -->
      <div class="order-compact-footer">
        <button type="button" id="btnToggleOrderDetail_${escapeHtml(orderCode)}" class="btn btn-outline btn-sm btn-toggle-order-detail ${isExpanded ? 'is-expanded' : ''}" aria-expanded="${isExpanded ? 'true' : 'false'}" onclick="toggleCustomerOrderDetail('${escapeHtml(orderCode)}')">
          <i class="fa-solid ${isExpanded ? 'fa-chevron-up' : 'fa-chevron-down'}"></i> ${isExpanded ? (isEnCard ? 'Collapse' : 'Thu gọn') : (isEnCard ? 'View details' : 'Xem chi tiết')}
        </button>
        <div class="order-compact-actions">
          ${needsQrTransfer ? `
            <button type="button" class="btn btn-outline btn-sm" style="font-size:11.5px; padding:5px 10px; color:#0284c7; border-color:#bae6fd; background:#f0f9ff; font-weight:700;" onclick="${hasUnread ? `markCustomerOrderNotificationsRead(${orderIdNum}, '${escapeHtml(orderCode)}'); ` : ''}toggleOrderQrPanel('${escapeHtml(orderCode)}')">
              <i class="fa-solid fa-qrcode"></i> ${isDeposit ? `QR Cọc 30% (${formatVND(depositAmount)})` : `Thanh toán QR (${formatVND(fin.productPayable)})`}
            </button>
          ` : ''}
          ${canConfirmReceived ? `
            <button type="button" class="btn btn-primary btn-sm" style="background:#16a34a; border-color:#16a34a; font-size:11.5px; padding:6px 12px;" onclick="customerConfirmOrderReceived('${escapeHtml(orderCode)}')">
              <i class="fa-solid fa-circle-check"></i> Đã nhận được hàng
            </button>
          ` : ''}
          ${canCancel ? `
            <button type="button" class="btn btn-outline btn-sm" style="color:#dc2626; border-color:#fca5a5; font-size:11.5px; padding:5px 10px;" onclick="cancelMyOrder('${escapeHtml(orderCode)}')">
              <i class="fa-solid fa-ban"></i> Hủy đơn
            </button>
          ` : ''}
        </div>
      </div>

      <!-- NGĂN CHI TIẾT ĐẦY ĐỦ (Ẩn mặc định, chỉ mở khi khách bấm "Xem chi tiết") -->
      <div id="orderDetailDrawer_${escapeHtml(orderCode)}" class="order-card-detail-drawer ${isExpanded ? 'is-expanded' : ''}" style="display:${isExpanded ? 'block' : 'none'};">
        ${ordStatus !== 'CANCELLED' ? `
          <div class="order-progress-track" style="margin:12px 0;">
            ${progressSteps.map(s => {
              const isDone = activeStep > s.step || ordStatus === 'DELIVERED';
              const isCurr = activeStep === s.step && ordStatus !== 'DELIVERED';
              return `
                <div class="order-step-node ${isDone ? 'completed' : ''} ${isCurr ? 'active' : ''}">
                  <div class="order-step-circle"><i class="fa-solid ${isDone ? 'fa-check' : s.icon}"></i></div>
                  <div class="order-step-label">${s.label}</div>
                </div>
              `;
            }).join('')}
          </div>
        ` : ''}

        ${ordStatus === 'CANCELLED' ? (() => {
          const { cleanReason, isCustCancel, isAutoTimeout } = parseOrderCancelMeta(ord.CancelReason || ord.cancelReason);
          const cancelTitle = isAutoTimeout
            ? `ĐƠN HÀNG #${escapeHtml(orderCode)} ĐÃ TỰ ĐỘNG HỦY DO QUÁ HẠN 5 PHÚT`
            : (isCustCancel
                ? `ĐƠN HÀNG #${escapeHtml(orderCode)} ĐÃ ĐƯỢC BẠN HỦY`
                : `ĐƠN HÀNG #${escapeHtml(orderCode)} ĐÃ BỊ HỦY BỞI QUẢN TRỊ VIÊN`);
          const cancelBorder = isCustCancel && !isAutoTimeout ? '1.5px solid #f59e0b' : '1.5px solid #ef4444';
          const titleColor = isCustCancel && !isAutoTimeout ? '#b45309' : '#dc2626';
          const bgReason = isCustCancel && !isAutoTimeout ? '#fffbeb' : '#fef2f2';
          return `
            <div style="background:#ffffff; border:${cancelBorder}; border-radius:10px; padding:12px 14px; margin-bottom:12px; text-align:left;">
              <div style="font-size:13px; font-weight:800; color:${titleColor};">${cancelTitle}</div>
              <div style="margin-top:6px; background:${bgReason}; border-radius:6px; padding:7px 10px; font-size:12.5px; color:#374151;">
                <strong>Lý do:</strong> <span style="color:${titleColor}; font-weight:700;">${escapeHtml(cleanReason)}</span>
              </div>
              <div style="margin-top:8px; display:flex; gap:8px; flex-wrap:wrap; align-items:center;">
                <a href="tel:0981903400" class="btn btn-sm" style="background:#dc2626; color:#fff; border:none; padding:5px 11px; border-radius:6px; font-size:11.5px; font-weight:700; text-decoration:none;"><i class="fa-solid fa-phone"></i> 0981.903.400</a>
                <a href="https://zalo.me/0981903400" target="_blank" class="btn btn-sm" style="background:#fff; color:#0284c7; border:1px solid #0284c7; padding:5px 11px; border-radius:6px; font-size:11.5px; font-weight:700; text-decoration:none;"><i class="fa-solid fa-comments"></i> Zalo Hỗ Trợ</a>
              </div>
            </div>
          `;
        })() : (isApproved ? (isWaitingPreOrder ? `
          <div style="background:#f5f3ff; border:1px solid #c4b5fd; border-radius:10px; padding:10px 12px; margin-bottom:12px; font-size:12px; color:#4c1d95;">
            <strong>Đã xác nhận cọc Pre-Order thành công!</strong> Shop sẽ chủ động thông báo ngay khi lô xe cập bến Biên Hòa.
          </div>
        ` : (wasPreOrder && isStockArrived ? `
          <div style="background:#f0fdf4; border:1px solid #22c55e; border-radius:10px; padding:10px 12px; margin-bottom:12px; font-size:12px; color:#14532d;">
            <strong>Lô Pre-Order đã về kho Biên Hòa!</strong> Shop đang đóng gói chống sốc gửi SPX Express${codToCollect > 0 ? ` (Trả bưu tá khi nhận: <strong>${formatVND(codToCollect)}</strong>)` : ''}.
          </div>
        ` : `
          <div style="background:#f0fdf4; border:1px solid #86efac; border-radius:10px; padding:10px 12px; margin-bottom:12px; font-size:12px; color:#166534;">
            <strong>Admin đã xác nhận đơn hàng!</strong> ${trackingCode ? 'Kiện xe đã bàn giao cho SPX Express kèm mã vận đơn bên dưới.' : 'Kiện xe đang được đóng gói chống sốc gửi SPX Express.'}
          </div>
        `)) : `
          <div style="background:#fffbeb; border:1px solid #fde68a; border-radius:10px; padding:10px 12px; margin-bottom:12px; font-size:12px; color:#92400e;">
            <strong>Đang chờ Admin duyệt đơn:</strong> Trạng thái và mã vận đơn SPX sẽ tự động cập nhật tại đây.
          </div>
        `)}

        ${trackingCode && ordStatus !== 'CANCELLED' ? `
          <div class="spx-tracking-card" style="margin-bottom:12px; border:1.5px solid #fb923c; background:linear-gradient(135deg, #fff7ed 0%, #ffedd5 100%);">
            <div class="spx-card-header">
              <span class="spx-badge-pill"><i class="fa-solid fa-truck-fast"></i> VẬN ĐƠN SPX EXPRESS</span>
              <span style="font-size:11.5px; color:#c2410c; font-weight:800;">Đã có mã vận đơn</span>
            </div>
            <div class="spx-code-box" style="margin-top:8px;">
              <div>
                <div style="font-size:10px; color:#9a3412; text-transform:uppercase; font-weight:800;">Mã vận đơn SPX:</div>
                <div class="spx-code-val" style="font-size:17px; letter-spacing:0.8px;">${escapeHtml(trackingCode)}</div>
              </div>
              <div style="display:flex; gap:6px; flex-wrap:wrap;">
                <button type="button" class="btn-copy-spx" onclick="copyToClipboard('${escapeHtml(trackingCode)}', 'Đã sao chép mã vận đơn SPX: ${escapeHtml(trackingCode)}')">
                  <i class="fa-regular fa-copy"></i> Sao chép mã SPX
                </button>
                <a href="https://spx.vn/vi" target="_blank" class="btn-open-spx-link" style="margin:0; padding:7px 11px; font-size:11.5px;">
                  <i class="fa-solid fa-arrow-up-right-from-square"></i> spx.vn/vi
                </a>
              </div>
            </div>
          </div>
        ` : ''}

        <div class="order-detail-grid-2col">
          <div class="order-detail-box">
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
              <span style="font-size:11px; font-weight:800; color:#475569; text-transform:uppercase;">Thông tin nhận hàng</span>
              ${canEditShipping ? `
                <button type="button" onclick="openEditOrderShippingModal('${escapeHtml(orderCode)}')" style="border:none; background:#eff6ff; color:#1d4ed8; font-size:11px; font-weight:700; padding:2px 8px; border-radius:6px; cursor:pointer;">
                  <i class="fa-solid fa-pen-to-square"></i> Sửa địa chỉ
                </button>
              ` : ''}
            </div>
            <div style="font-size:12px; color:#334155; line-height:1.55;">
              <div>Người nhận: <strong>${escapeHtml(fullName)}</strong> • SĐT: <strong>${escapeHtml(phone)}</strong></div>
              <div>Địa chỉ: <span>${escapeHtml(address)}</span></div>
              ${note ? `<div style="color:#64748b; font-style:italic;">Ghi chú: ${escapeHtml(note)}</div>` : ''}
            </div>
          </div>

          <div class="order-detail-box">
            <div style="font-size:11px; font-weight:800; color:#475569; text-transform:uppercase; margin-bottom:6px;">Chi tiết thanh toán</div>
            <div style="font-size:12px; line-height:1.65;">
              ${hasAnyPriceReduction ? `
                <div style="display:flex; justify-content:space-between; color:#64748b;">
                  <span>Giá niêm yết (trước giảm):</span>
                  <del>${formatVND(origGoodsWithExtras)}</del>
                </div>
              ` : ''}
              <div style="display:flex; justify-content:space-between; color:#334155;">
                <span>Tiền hàng${fin.protectorFee > 0 ? ' (+Protector)' : ''}${fin.discountAmount > 0 ? ' (-Voucher)' : ''}:</span>
                <strong>${formatVND(fin.productPayable)}</strong>
              </div>
              ${(() => {
                const isPickupOrd = String(ord.shippingMethod || ord.ShippingMethod || '').toUpperCase().includes('PICKUP');
                const remainLabel = isPickupOrd ? 'Trả tại Showroom khi nhận:' : 'Trả bưu tá SPX khi nhận:';
                return `
              <div style="display:flex; justify-content:space-between; color:#0369a1;">
                <span>${isPickupOrd ? 'Nhận tại Showroom Biên Hòa:' : 'Phí ship SPX Express:'}</span>
                <strong>${isPickupOrd || shippingFee === 0 ? '0đ (Miễn phí)' : formatVND(shippingFee)}</strong>
              </div>
              <div style="display:flex; justify-content:space-between; color:#0f172a; font-weight:800;">
                <span>${isPickupOrd ? 'Tổng giá trị đơn (Showroom):' : 'Tổng giá trị đơn (Hàng + Ship):'}</span>
                <strong>${formatVND(total)}</strong>
              </div>
              ${isDeposit ? `
                <div style="display:flex; justify-content:space-between; color:#2563eb; margin-top:2px;">
                  <span>Cọc 30% tiền hàng:</span>
                  <strong>${formatVND(depositAmount)} <em style="font-size:11px; font-weight:normal;">(${isPartiallyPaid || isPaid ? 'Đã nhận' : 'Chờ cọc'})</em></strong>
                </div>
                <div style="display:flex; justify-content:space-between; font-weight:800; color:${codToCollect === 0 ? '#15803d' : '#dc2626'}; margin-top:3px; padding-top:5px; border-top:1px solid #f1f5f9;">
                  <span>${remainLabel}</span>
                  <span>${codToCollect === 0 ? '0đ (Hoàn tất)' : formatVND(codToCollect)}</span>
                </div>
              ` : (isTransfer ? `
                <div style="display:flex; justify-content:space-between; color:#0284c7; margin-top:2px;">
                  <span>Chuyển khoản 100% tiền hàng:</span>
                  <strong>${formatVND(fin.productPayable)} <em style="font-size:11px; font-weight:normal;">(${isPaid ? 'Đã nhận đủ' : 'Chờ QR'})</em></strong>
                </div>
                <div style="display:flex; justify-content:space-between; font-weight:800; color:${codToCollect === 0 ? '#15803d' : '#c2410c'}; margin-top:3px; padding-top:5px; border-top:1px solid #f1f5f9;">
                  <span>${remainLabel}</span>
                  <span>${codToCollect === 0 ? '0đ (Hoàn tất)' : formatVND(codToCollect)}</span>
                </div>
              ` : `
                <div style="display:flex; justify-content:space-between; color:#1d4ed8; margin-top:2px;">
                  <span>Hình thức:</span>
                  <strong>${isPickupOrd ? 'Thanh toán tại Showroom (VIP Bạch Kim+)' : 'Ship COD SPX (VIP Bạch Kim+)'}</strong>
                </div>
                <div style="display:flex; justify-content:space-between; font-weight:800; color:${isPaid ? '#15803d' : '#dc2626'}; margin-top:3px; padding-top:5px; border-top:1px solid #f1f5f9;">
                  <span>${remainLabel}</span>
                  <span>${isPaid || codToCollect === 0 ? '0đ (Hoàn tất)' : formatVND(codToCollect)}</span>
                </div>
              `)}
                `;
              })()}
            </div>
          </div>
        </div>

        ${needsQrTransfer ? `
          <div id="qrPanel_${escapeHtml(orderCode)}" style="display:none; background:#f0f9ff; border:1.5px solid #bae6fd; border-radius:12px; padding:14px; margin-top:12px;">
            <div id="payosQrBox_${escapeHtml(orderCode)}" style="min-height:150px; display:flex; flex-direction:column; align-items:center; justify-content:center;">
              <div class="pulse-spinner" style="border-color:#0284c7; border-top-color:transparent; margin-bottom:10px;"></div>
              <div style="font-size:12.5px; font-weight:700; color:#0369a1;">Đang tải mã VietQR PayOS chính thức từ ngân hàng...</div>
            </div>
          </div>
        ` : ''}

        <div class="order-detail-secondary-actions">
          <button type="button" class="btn btn-outline btn-sm" style="font-size:11.5px; padding:5px 10px;" onclick="${hasUnread ? `markCustomerOrderNotificationsRead(${orderIdNum}, '${escapeHtml(orderCode)}'); ` : ''}printCustomerOrderInvoice('${escapeHtml(orderCode)}')">
            <i class="fa-solid fa-print"></i> In hóa đơn
          </button>
          <button type="button" class="btn btn-outline btn-sm" style="font-size:11.5px; padding:5px 10px;" onclick="reorderCustomerOrder('${escapeHtml(orderCode)}')">
            <i class="fa-solid fa-cart-plus"></i> Mua lại đơn này
          </button>
          ${canEditShipping ? `
            <button type="button" class="btn btn-outline btn-sm" style="font-size:11.5px; padding:5px 10px; color:#1d4ed8; border-color:#bfdbfe;" onclick="openEditOrderShippingModal('${escapeHtml(orderCode)}')">
              <i class="fa-solid fa-pen-to-square"></i> Đổi địa chỉ nhận
            </button>
          ` : ''}
          <button type="button" class="btn btn-outline btn-sm" style="font-size:11.5px; padding:5px 10px; color:#15803d; border-color:#86efac; background:#f0fdf4; font-weight:700;" onclick="openAiChatForOrderSupport('${escapeHtml(orderCode)}')">
            <i class="fa-solid fa-wand-magic-sparkles"></i> Hỏi AI về đơn này
          </button>
        </div>
      </div>
    </div>
  `;
}

window._openCustomerQrPanels = window._openCustomerQrPanels || new Set();
window._customerQrPollers = window._customerQrPollers || {};
window._customerQrInFlight = window._customerQrInFlight || {};

async function pollCustomerOrderQrOnce(orderCode) {
  if (!orderCode || window._customerQrInFlight[orderCode]) return;
  if (typeof document !== 'undefined' && document.hidden) return;
  const modalOpen = document.getElementById('myOrdersModal')?.classList.contains('active');
  const el = document.getElementById(`qrPanel_${orderCode}`);
  if (!el || el.style.display === 'none' || !modalOpen) {
    stopCustomerOrderQrPolling(orderCode);
    return;
  }
  window._customerQrInFlight[orderCode] = true;
  try {
    const res = await safeFetch(`/api/orders/check-status/${encodeURIComponent(orderCode)}`);
    if (res && res.success && res.data) {
      const ord = api.normalizeOrderObject ? api.normalizeOrderObject(res.data) : res.data;
      const isPaid = ord.paymentStatus === 'PAID' || ord.paymentStatus === 'PARTIALLY_PAID';
      const isApproved = ord.status === 'CONFIRMED' || ord.status === 'PREPARING' || ord.status === 'SHIPPING' || ord.status === 'DELIVERED';
      if (isPaid || isApproved) {
        stopCustomerOrderQrPolling(orderCode);
        el.style.display = 'none';
        window._openCustomerQrPanels.delete(orderCode);
        showToast(`🎉 Đã khớp lệnh thanh toán thành công cho đơn #${orderCode}!`, 'success');
        if (typeof triggerConfetti === 'function') triggerConfetti();
        if (typeof loadMyOrdersList === 'function') loadMyOrdersList(true);
      }
    }
  } catch (_) {
  } finally {
    delete window._customerQrInFlight[orderCode];
  }
}

function startCustomerOrderQrPolling(orderCode) {
  if (!orderCode) return;
  stopCustomerOrderQrPolling(orderCode);
  if (!window.__custQrVisBound && typeof document !== 'undefined') {
    window.__custQrVisBound = true;
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) return;
      if (!document.getElementById('myOrdersModal')?.classList.contains('active')) return;
      window._openCustomerQrPanels.forEach((code) => pollCustomerOrderQrOnce(code));
    });
  }
  window._customerQrPollers[orderCode] = setInterval(() => {
    pollCustomerOrderQrOnce(orderCode);
  }, 5000);
}

function stopCustomerOrderQrPolling(orderCode) {
  if (window._customerQrPollers && window._customerQrPollers[orderCode]) {
    clearInterval(window._customerQrPollers[orderCode]);
    delete window._customerQrPollers[orderCode];
  }
}

async function customerReportTransfer(orderCode, btnEl) {
  if (!orderCode) return;
  if (btnEl) {
    btnEl.disabled = true;
    btnEl.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Đang báo Admin...';
  }
  try {
    const res = await safeFetch('/api/orders/notify-transfer', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ orderCode })
    });
    if (res && res.success) {
      showToast(`✅ Đã gửi thông báo chuyển khoản MB Bank đơn #${orderCode} tới Admin!`, 'success');
      if (btnEl) {
        btnEl.innerHTML = '<i class="fa-solid fa-circle-check"></i> Đã báo Admin • Đang đối soát';
        btnEl.style.background = '#059669';
        btnEl.style.borderColor = '#059669';
      }
      triggerInstantPayOSCheck(orderCode);
      if (typeof loadMyOrdersList === 'function') {
        setTimeout(() => loadMyOrdersList(true), 800);
      }
    } else {
      showToast(res.message || 'Chưa thể gửi thông báo, vui lòng thử lại', 'error');
      if (btnEl) {
        btnEl.disabled = false;
        btnEl.innerHTML = '<i class="fa-solid fa-building-columns"></i> Tôi đã chuyển khoản MB Bank';
      }
    }
  } catch (err) {
    showToast('Lỗi gửi báo chuyển khoản: ' + err.message, 'error');
    if (btnEl) {
      btnEl.disabled = false;
      btnEl.innerHTML = '<i class="fa-solid fa-building-columns"></i> Tôi đã chuyển khoản MB Bank';
    }
  }
}
window.customerReportTransfer = customerReportTransfer;
window.startCustomerOrderQrPolling = startCustomerOrderQrPolling;
window.stopCustomerOrderQrPolling = stopCustomerOrderQrPolling;

window._customerPayosQrCache = window._customerPayosQrCache || {};
window._customerPayosInFlight = window._customerPayosInFlight || {};
const PAYOS_CLIENT_CACHE_KEY = 'minigt_payos_qr_cache_v1';
const PAYOS_CLIENT_CACHE_TTL_MS = 15 * 60 * 1000;

function getCachedPayosQr(orderCode, expectedAmount = 0) {
  if (!orderCode) return null;
  const now = Date.now();
  let entry = window._customerPayosQrCache[orderCode] || null;
  if (!entry) {
    try {
      const stored = JSON.parse(sessionStorage.getItem(PAYOS_CLIENT_CACHE_KEY) || '{}');
      if (stored && stored[orderCode]) {
        entry = stored[orderCode];
        window._customerPayosQrCache[orderCode] = entry;
      }
    } catch (_) {}
  }
  if (!entry || !entry.data) return null;
  if ((now - Number(entry.cachedAt || 0)) > PAYOS_CLIENT_CACHE_TTL_MS) return null;
  const cachedAmt = Math.round(Number(entry.data.amount || 0));
  const expAmt = Math.round(Number(expectedAmount || 0));
  if (expAmt > 0 && cachedAmt > 0 && cachedAmt !== expAmt) return null;
  return entry.data;
}

function setCachedPayosQr(orderCode, data) {
  if (!orderCode || !data) return;
  const record = { data, cachedAt: Date.now() };
  window._customerPayosQrCache[orderCode] = record;
  try {
    const stored = JSON.parse(sessionStorage.getItem(PAYOS_CLIENT_CACHE_KEY) || '{}');
    const clean = (stored && typeof stored === 'object') ? stored : {};
    clean[orderCode] = record;
    const keys = Object.keys(clean);
    if (keys.length > 15) {
      keys.sort((a, b) => Number(clean[a]?.cachedAt || 0) - Number(clean[b]?.cachedAt || 0));
      keys.slice(0, keys.length - 15).forEach(k => delete clean[k]);
    }
    sessionStorage.setItem(PAYOS_CLIENT_CACHE_KEY, JSON.stringify(clean));
  } catch (_) {}
}

function renderPayosQrSuccessHTML(box, orderCode, d) {
  if (!box || !d) return;
  box.dataset.loaded = 'true';
  box.dataset.loading = 'false';

  const transferAmount = Number(d.amount || 0);
  const memoCode = String(orderCode).startsWith('MGT') ? String(orderCode) : `MGT ${orderCode}`;
  const bankAcc = d.accountNumber || storeSettings?.bank_account_no || '87654321082007';
  const accName = d.accountName || storeSettings?.bank_account_name || 'DO QUOC THINH';
  const qrImageSrc = (d.qrCode && (d.qrCode.startsWith('http') || d.qrCode.startsWith('data:image')))
    ? d.qrCode
    : `https://img.vietqr.io/image/${d.bin || '970422'}-${bankAcc}-compact2.png?amount=${Math.round(transferAmount)}&addInfo=${encodeURIComponent(memoCode)}&accountName=${encodeURIComponent(accName)}`;

  box.innerHTML = `
    <div style="display:grid; grid-template-columns:minmax(180px, 210px) 1fr; gap:16px; align-items:center; width:100%;">
      <div style="text-align:center;">
        <img src="${qrImageSrc}" onerror="this.onerror=null; this.src='image/qr-mb-doquocthinh.png';" alt="VietQR PayOS" style="width:100%; max-width:210px; border-radius:10px; border:2px solid #0284c7; background:#fff; padding:5px; box-shadow:0 4px 14px rgba(2,132,199,0.15); display:block; margin:0 auto;">
        <div style="font-size:11px; color:#0369a1; margin-top:5px; font-weight:700;"><i class="fa-solid fa-qrcode"></i> ${d.isFallbackBankQr ? 'Quét mã VietQR MB Bank' : 'Quét mã PayOS VietQR tự động'}</div>
      </div>
      <div style="font-size:12.5px; color:#0f172a; line-height:1.65;">
        <div>Ngân hàng: <strong>Ngân hàng Quân Đội (MB Bank)</strong> • Chủ TK: <strong>${escapeHtml(accName)}</strong></div>
        <div style="margin-top:2px;">
          ${d.isFallbackBankQr ? 'STK MB Bank' : 'STK PayOS'}: <strong style="color:#0284c7; font-family:var(--font-mono, monospace); font-size:14px; font-weight:800;">${escapeHtml(bankAcc)}</strong>
          <button type="button" class="btn-copy-mini" onclick="copyToClipboard('${escapeHtml(bankAcc)}', 'Đã sao chép số tài khoản!')"><i class="fa-regular fa-copy"></i> Copy</button>
        </div>
        <div style="margin-top:2px;">
          Số tiền cần chuyển: <strong style="color:#dc2626; font-size:14.5px; font-weight:900;">${formatVND(transferAmount)}</strong>
          <button type="button" class="btn-copy-mini" onclick="copyToClipboard('${transferAmount}', 'Đã sao chép số tiền!')"><i class="fa-regular fa-copy"></i></button>
        </div>
        <div style="margin-top:2px;">
          Nội dung CK: <strong style="color:#0284c7; font-family:var(--font-mono, monospace); font-size:13.5px; background:#e0f2fe; padding:2px 8px; border-radius:4px;">${escapeHtml(memoCode)}</strong>
          <button type="button" class="btn-copy-mini" style="background:#0284c7; color:#fff;" onclick="copyToClipboard('${escapeHtml(memoCode)}', 'Đã sao chép nội dung CK!')"><i class="fa-regular fa-copy"></i> Copy</button>
        </div>
        <div style="margin-top:10px; display:flex; gap:8px; flex-wrap:wrap;">
          ${d.checkoutUrl ? `
            <a href="${d.checkoutUrl}" target="_blank" class="btn btn-sm" style="background:#0284c7; color:#fff; border:none; padding:7px 13px; border-radius:6px; font-size:11.5px; font-weight:700; text-decoration:none; display:inline-flex; align-items:center; gap:5px;">
              <i class="fa-solid fa-arrow-up-right-from-square"></i> Cổng PayOS ↗
            </a>
          ` : `
            <button type="button" class="btn btn-sm" style="background:#fff; color:#0284c7; border:1px solid #0284c7; padding:7px 12px; border-radius:6px; font-size:11.5px; font-weight:700; display:inline-flex; align-items:center; gap:5px; cursor:pointer;" onclick="loadPayosQrForOrderPanel('${escapeHtml(orderCode)}', { forceRefresh: true })">
              <i class="fa-solid fa-rotate"></i> Thử lấy link PayOS
            </button>
          `}
          <button type="button" class="btn btn-sm" style="background:#16a34a; color:#fff; border:none; padding:7px 13px; border-radius:6px; font-size:11.5px; font-weight:700; display:inline-flex; align-items:center; gap:5px; cursor:pointer;" onclick="triggerInstantPayOSCheck('${escapeHtml(orderCode)}')">
            <i class="fa-solid fa-arrows-rotate"></i> Kiểm tra nhận tiền
          </button>
          <button type="button" class="btn btn-sm" style="background:#0284c7; color:#fff; border:none; padding:7px 13px; border-radius:6px; font-size:11.5px; font-weight:700; display:inline-flex; align-items:center; gap:5px; cursor:pointer;" onclick="customerReportTransfer('${escapeHtml(orderCode)}', this)">
            <i class="fa-solid fa-building-columns"></i> Tôi đã chuyển khoản MB Bank
          </button>
        </div>
      </div>
    </div>
  `;
}

function restoreOpenCustomerQrPanels() {
  if (!window._openCustomerQrPanels || window._openCustomerQrPanels.size === 0) return;
  Array.from(window._openCustomerQrPanels).forEach(code => {
    const p = document.getElementById(`qrPanel_${code}`);
    if (p) {
      p.style.display = 'block';
      loadPayosQrForOrderPanel(code);
      startCustomerOrderQrPolling(code);
    } else {
      window._openCustomerQrPanels.delete(code);
      stopCustomerOrderQrPolling(code);
    }
  });
}

function purgePayosQrCacheForOrder(orderCode) {
  const code = String(orderCode || '').trim().toUpperCase();
  if (!code) return;
  if (window._customerPayosQrCache) {
    delete window._customerPayosQrCache[code];
    delete window._customerPayosQrCache[orderCode];
  }
  if (window._customerPayosInFlight) {
    delete window._customerPayosInFlight[code];
    delete window._customerPayosInFlight[orderCode];
  }
  try {
    const stored = JSON.parse(sessionStorage.getItem(PAYOS_CLIENT_CACHE_KEY) || '{}');
    if (stored && typeof stored === 'object') {
      delete stored[code];
      delete stored[orderCode];
      sessionStorage.setItem(PAYOS_CLIENT_CACHE_KEY, JSON.stringify(stored));
    }
  } catch (_) {}
}

async function updateCustomerOrderItemQty(orderCode, orderItemId, nextQuantity, btnEl) {
  const cleanCode = String(orderCode || '').trim().toUpperCase();
  const oiId = Number(orderItemId || 0);
  const qty = parseInt(nextQuantity, 10);
  if (!cleanCode || oiId <= 0 || !Number.isFinite(qty) || qty < 1) return;

  const ctrl = btnEl ? btnEl.closest('.order-item-qty-ctrl') : null;
  const card = btnEl ? btnEl.closest('.customer-order-card') : document.getElementById(`custOrderCard_${cleanCode}`);
  const allBtns = card ? Array.from(card.querySelectorAll('.order-qty-btn')) : (ctrl ? Array.from(ctrl.querySelectorAll('.order-qty-btn')) : []);
  const prevBtnHtml = btnEl ? btnEl.innerHTML : '';

  allBtns.forEach(b => { b.disabled = true; });
  if (btnEl) {
    btnEl.innerHTML = '<i class="fa-solid fa-spinner fa-spin" style="font-size:10px;"></i>';
  }

  try {
    let res = null;
    if (api && api.orders && typeof api.orders.updateItems === 'function') {
      res = await api.orders.updateItems(cleanCode, [{ orderItemId: oiId, quantity: qty }]);
    } else {
      res = await safeFetch(`/api/orders/${encodeURIComponent(cleanCode)}/items`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ items: [{ orderItemId: oiId, quantity: qty }] })
      });
    }

    if (res && res.success && res.data) {
      const updatedOrd = api && api.normalizeOrderObject ? api.normalizeOrderObject(res.data) : res.data;
      if (typeof upsertSharedOrder === 'function') upsertSharedOrder(updatedOrd);

      if (Array.isArray(myOrdersCache)) {
        const idx = myOrdersCache.findIndex(o => String(o.OrderCode || o.orderCode || o.code || '').toUpperCase() === cleanCode);
        if (idx >= 0) {
          updatedOrd.unreadNotificationCount = myOrdersCache[idx].unreadNotificationCount || 0;
          updatedOrd.hasUnreadUpdate = Boolean(updatedOrd.unreadNotificationCount > 0);
          myOrdersCache[idx] = updatedOrd;
        }
      }

      // Purge both in-memory & sessionStorage PayOS QR caches for this orderCode so QR regenerates with new total
      purgePayosQrCacheForOrder(cleanCode);

      const myOrdersContainer = document.getElementById('myOrdersModalContent');
      if (myOrdersContainer && document.getElementById('myOrdersModal')?.classList.contains('active')) {
        window._lastMyOrdersRenderSnapshot = computeOrdersRenderSnapshot(myOrdersCache);
        renderMyOrdersCenterUI(myOrdersContainer);
      }

      const trackingModal = document.getElementById('trackingModal');
      if (trackingModal && trackingModal.classList.contains('active')) {
        const trackingResults = document.getElementById('trackingResults');
        if (trackingResults && typeof renderTrackingResults === 'function') {
          renderTrackingResults([updatedOrd]);
        }
      }

      const box = document.getElementById(`payosQrBox_${cleanCode}`);
      if (box) {
        box.dataset.loaded = 'false';
        box.dataset.loading = 'false';
      }

      if (typeof restoreOpenCustomerQrPanels === 'function') {
        restoreOpenCustomerQrPanels();
      }

      const qrPanel = document.getElementById(`qrPanel_${cleanCode}`);
      const isQrOpen = Boolean((window._openCustomerQrPanels && window._openCustomerQrPanels.has(cleanCode)) || (qrPanel && qrPanel.style.display !== 'none' && qrPanel.style.display !== ''));
      if (isQrOpen && typeof loadPayosQrForOrderPanel === 'function') {
        loadPayosQrForOrderPanel(cleanCode, { forceRefresh: true });
      }

      if (typeof loadProducts === 'function') {
        loadProducts().catch(() => {});
      }

      const isEn = typeof currentSiteLang !== 'undefined' && currentSiteLang === 'en';
      showToast(isEn ? `Updated #${cleanCode} quantity & total price!` : `Đã cập nhật số lượng & tính lại tổng đơn #${cleanCode}!`, 'success');
    } else {
      throw new Error(res?.message || 'Không thể cập nhật số lượng sản phẩm');
    }
  } catch (err) {
    showToast(err?.message || 'Không thể cập nhật số lượng sản phẩm', 'error');
    if (btnEl) btnEl.innerHTML = prevBtnHtml;
    if (typeof loadMyOrdersList === 'function') loadMyOrdersList(true);
  }
}
window.updateCustomerOrderItemQty = updateCustomerOrderItemQty;

function toggleOrderQrPanel(orderCode) {
  const drawer = document.getElementById(`orderDetailDrawer_${orderCode}`);
  if (drawer && drawer.style.display === 'none') {
    if (typeof toggleCustomerOrderDetail === 'function') {
      toggleCustomerOrderDetail(orderCode);
    } else {
      drawer.style.display = 'block';
    }
  }
  const el = document.getElementById(`qrPanel_${orderCode}`);
  if (!el) return;
  const isCurrentlyOpen = el.style.display !== 'none' && el.style.display !== '';
  if (isCurrentlyOpen) {
    el.style.display = 'none';
    window._openCustomerQrPanels.delete(orderCode);
    stopCustomerOrderQrPolling(orderCode);
  } else {
    el.style.display = 'block';
    window._openCustomerQrPanels.add(orderCode);
    const ord = typeof findOrderInCustomerMemory === 'function' ? findOrderInCustomerMemory(orderCode) : null;
    if (ord && Number(ord.unreadNotificationCount || 0) > 0) {
      markCustomerOrderNotificationsRead(ord.orderId || ord.id || 0, orderCode);
    }
    loadPayosQrForOrderPanel(orderCode);
    startCustomerOrderQrPolling(orderCode);
  }
}

async function loadPayosQrForOrderPanel(orderCode, options = {}) {
  const box = document.getElementById(`payosQrBox_${orderCode}`);
  if (!box) return;
  const forceRefresh = Boolean(options.forceRefresh);
  if (!forceRefresh && box.dataset.loaded === 'true') return;
  if (!forceRefresh && box.dataset.loading === 'true') return;

  const ord = findOrderInCustomerMemory(orderCode);
  const fin = computeCustomerOrderFinancials(ord || {});
  const expectedAmt = fin.qrTransferAmount > 0 ? fin.qrTransferAmount : fin.productPayable;

  // 1. Hiện TỨC THÌ (0ms) nếu đã có link/mã QR PayOS trong cache còn hiệu lực
  if (!forceRefresh) {
    const cachedQr = getCachedPayosQr(orderCode, expectedAmt);
    if (cachedQr) {
      renderPayosQrSuccessHTML(box, orderCode, cachedQr);
      return;
    }
  }

  box.dataset.loading = 'true';
  if (forceRefresh) {
    box.innerHTML = `
      <div class="pulse-spinner" style="border-color:#0284c7; border-top-color:transparent; margin-bottom:10px;"></div>
      <div style="font-size:12.5px; font-weight:700; color:#0369a1;">Đang kết nối lại cổng VietQR PayOS...</div>
    `;
  }

  try {
    let reqPromise = window._customerPayosInFlight[orderCode];
    if (!reqPromise || forceRefresh) {
      reqPromise = safeFetch(`/api/orders/${encodeURIComponent(orderCode)}/payos-link`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(forceRefresh ? { forceNew: true } : {})
      });
      window._customerPayosInFlight[orderCode] = reqPromise;
    }

    const timeoutPromise = new Promise((_, reject) =>
      setTimeout(() => reject(new Error('PayOS timeout')), 8500)
    );
    const res = await Promise.race([reqPromise, timeoutPromise]);

    if (res && res.success && res.data) {
      setCachedPayosQr(orderCode, res.data);
      const liveBox = document.getElementById(`payosQrBox_${orderCode}`);
      if (liveBox) renderPayosQrSuccessHTML(liveBox, orderCode, res.data);
    } else if (res && res.status === 409) {
      // Đơn đã thanh toán xong trong lúc mở lại -> ẩn khung QR & cập nhật danh sách
      window._openCustomerQrPanels.delete(orderCode);
      stopCustomerOrderQrPolling(orderCode);
      if (typeof loadMyOrdersList === 'function') loadMyOrdersList(true);
    } else {
      const liveBox = document.getElementById(`payosQrBox_${orderCode}`);
      if (liveBox) renderManualBankQrInBox(liveBox, orderCode);
    }
  } catch (err) {
    console.warn('[loadPayosQrForOrderPanel fallback]', err?.message || err);
    const liveBox = document.getElementById(`payosQrBox_${orderCode}`);
    if (liveBox) renderManualBankQrInBox(liveBox, orderCode);
  } finally {
    delete window._customerPayosInFlight[orderCode];
    const liveBox = document.getElementById(`payosQrBox_${orderCode}`);
    if (liveBox) liveBox.dataset.loading = 'false';
  }
}

function renderManualBankQrInBox(box, orderCode) {
  if (!box) return;
  box.dataset.loaded = 'true';
  box.dataset.loading = 'false';
  const ord = findOrderInCustomerMemory(orderCode);
  const fin = computeCustomerOrderFinancials(ord || {});
  const amt = Math.round(fin.qrTransferAmount > 0 ? fin.qrTransferAmount : fin.productPayable);
  const memo = String(orderCode).startsWith('MGT') ? String(orderCode) : `MGT ${orderCode}`;
  const bankAcc = storeSettings?.bank_account_no || '87654321082007';
  const bankOwner = storeSettings?.bank_account_name || 'DO QUOC THINH';
  const dynamicQrUrl = amt > 0
    ? `https://img.vietqr.io/image/970422-${bankAcc}-compact2.png?amount=${amt}&addInfo=${encodeURIComponent(memo)}&accountName=${encodeURIComponent(bankOwner)}`
    : 'image/qr-mb-doquocthinh.png';

  box.innerHTML = `
    <div style="display:grid; grid-template-columns:minmax(180px, 210px) 1fr; gap:16px; align-items:center; width:100%;">
      <div style="text-align:center;">
        <img src="${dynamicQrUrl}" onerror="this.onerror=null; this.src='image/qr-mb-doquocthinh.png';" alt="MB Bank QR" style="width:100%; max-width:210px; border-radius:10px; border:2px solid #dc2626; background:#fff; padding:5px; box-shadow:0 4px 14px rgba(220,38,38,0.12); display:block; margin:0 auto;">
        <div style="font-size:11px; color:#b91c1c; margin-top:5px; font-weight:700;"><i class="fa-solid fa-qrcode"></i> Mã QR MB Bank ${escapeHtml(bankOwner)}</div>
      </div>
      <div style="font-size:12.5px; color:#0f172a; line-height:1.65;">
        <div>Ngân hàng: <strong>Ngân hàng Quân Đội (MB Bank)</strong> • Chủ TK: <strong>${escapeHtml(bankOwner)}</strong></div>
        <div style="margin-top:2px;">
          STK MB Bank: <strong style="color:#dc2626; font-family:var(--font-mono, monospace); font-size:14px; font-weight:800;">${escapeHtml(bankAcc)}</strong>
          <button type="button" class="btn-copy-mini" onclick="copyToClipboard('${escapeHtml(bankAcc)}', 'Đã sao chép STK!')"><i class="fa-regular fa-copy"></i> Copy</button>
        </div>
        <div style="margin-top:2px;">Số tiền cần chuyển cho Shop: <strong style="color:#dc2626; font-size:14.5px; font-weight:900;">${formatVND(amt)}</strong> ${fin.isPartialDeposit ? '<em style="font-size:11px; color:#64748b;">(Cọc 30% tiền hàng)</em>' : '<em style="font-size:11px; color:#64748b;">(100% tiền hàng, chưa gồm ship SPX)</em>'}</div>
        <div style="margin-top:2px;">Nội dung CK: <strong style="color:#1d4ed8; font-family:monospace; font-size:13.5px; background:#eff6ff; padding:2px 8px; border-radius:4px;">${escapeHtml(memo)}</strong> <button type="button" class="btn-copy-mini" style="background:#2563eb; color:#fff;" onclick="copyToClipboard('${escapeHtml(memo)}', 'Đã chép nội dung!')"><i class="fa-regular fa-copy"></i> Copy</button></div>
        <div style="margin-top:4px; font-size:11px; color:#0369a1;">Phí ship SPX Express <strong>${formatVND(fin.shippingFee)}</strong>: Bạn thanh toán riêng cho bưu tá khi nhận xe.</div>
        <div style="margin-top:8px; font-size:11.5px; color:#64748b; font-style:italic;">Sau khi chuyển khoản, Admin sẽ kiểm tra và duyệt đơn ngay cho bạn.</div>
        <div style="margin-top:10px; display:flex; gap:8px; flex-wrap:wrap;">
          <button type="button" class="btn btn-sm" style="background:#fff; color:#0284c7; border:1px solid #0284c7; padding:7px 12px; border-radius:6px; font-size:11.5px; font-weight:700; display:inline-flex; align-items:center; gap:5px; cursor:pointer;" onclick="loadPayosQrForOrderPanel('${escapeHtml(orderCode)}', { forceRefresh: true })">
            <i class="fa-solid fa-rotate"></i> Thử tải lại PayOS QR
          </button>
          <button type="button" class="btn btn-sm" style="background:#16a34a; color:#fff; border:none; padding:7px 13px; border-radius:6px; font-size:11.5px; font-weight:700; display:inline-flex; align-items:center; gap:5px; cursor:pointer;" onclick="triggerInstantPayOSCheck('${escapeHtml(orderCode)}')">
            <i class="fa-solid fa-arrows-rotate"></i> Kiểm tra nhận tiền
          </button>
          <button type="button" class="btn btn-sm" style="background:#0284c7; color:#fff; border:none; padding:7px 13px; border-radius:6px; font-size:11.5px; font-weight:700; display:inline-flex; align-items:center; gap:5px; cursor:pointer;" onclick="customerReportTransfer('${escapeHtml(orderCode)}', this)">
            <i class="fa-solid fa-building-columns"></i> Tôi đã chuyển khoản MB Bank
          </button>
        </div>
      </div>
    </div>
  `;
}

function findOrderInCustomerMemory(orderCode) {
  const fromCache = myOrdersCache.find(o => (o.OrderCode || o.orderCode || o.code) === orderCode);
  if (fromCache) return fromCache;
  if (typeof getSharedOrdersList === 'function') {
    return getSharedOrdersList().find(o => (o.OrderCode || o.orderCode || o.code) === orderCode) || null;
  }
  return null;
}

// Chức năng 1: Mở modal sửa địa chỉ / SĐT nhận hàng khi đơn chưa giao SPX
function openEditOrderShippingModal(orderCode) {
  const ord = findOrderInCustomerMemory(orderCode);
  const modal = document.getElementById('editOrderShippingModal');
  if (!modal) return;

  const codeLabelEl = document.getElementById('editShippingOrderCodeLabel');
  if (codeLabelEl) {
    codeLabelEl.textContent = `Đơn hàng #${orderCode} • Áp dụng khi chưa bàn giao cho bưu tá SPX Express.`;
  }

  document.getElementById('editShippingOrderCode').value = orderCode;
  document.getElementById('editShippingFullName').value = ord?.FullName || ord?.customer?.fullName || '';
  document.getElementById('editShippingPhone').value = ord?.Phone || ord?.customer?.phone || '';
  document.getElementById('editShippingAddress').value = ord?.Address || ord?.customer?.address || '';
  document.getElementById('editShippingNote').value = ord?.Note || ord?.note || '';

  const mountEl = document.getElementById('editShippingVnAddressMount');
  if (mountEl && typeof window.VNAddressSelector === 'function') {
    if (editShippingVnAddressSelector && typeof editShippingVnAddressSelector.destroy === 'function') {
      editShippingVnAddressSelector.destroy();
      editShippingVnAddressSelector = null;
    }
    editShippingVnAddressSelector = new window.VNAddressSelector({
      containerEl: mountEl,
      prefix: 'editShipping',
      onChange: (val) => {
        const hiddenEl = document.getElementById('editShippingAddress');
        if (hiddenEl) hiddenEl.value = val.address || '';
      }
    });
    editShippingVnAddressSelector.setValue({
      address_type: ord?.address_type ?? ord?.addressType ?? ord?.AddressType ?? 'new',
      province_code: ord?.province_code ?? ord?.provinceCode ?? null,
      province_name: ord?.province_name ?? ord?.provinceName ?? ord?.city ?? null,
      district_code: ord?.district_code ?? ord?.districtCode ?? null,
      district_name: ord?.district_name ?? ord?.districtName ?? ord?.district ?? null,
      ward_code: ord?.ward_code ?? ord?.wardCode ?? null,
      ward_name: ord?.ward_name ?? ord?.wardName ?? null,
      street_detail: ord?.street_detail ?? ord?.streetDetail ?? '',
      address: ord?.Address || ord?.address || ord?.customer?.address || ''
    });
  }

  modal.classList.add('active');
}

async function submitCustomerEditShipping(event) {
  if (event) event.preventDefault();
  const orderCode = document.getElementById('editShippingOrderCode')?.value.trim();
  const fullName = document.getElementById('editShippingFullName')?.value.trim();
  const phone = document.getElementById('editShippingPhone')?.value.trim();
  const note = document.getElementById('editShippingNote')?.value.trim();

  if (!orderCode || !fullName || !phone) {
    showToast('Vui lòng điền đầy đủ Họ tên và Số điện thoại nhận hàng!', 'error');
    return;
  }
  if (!isValidVNPhoneClient(phone)) {
    showToast('Số điện thoại nhận hàng không đúng định dạng (10–11 chữ số)!', 'error');
    document.getElementById('editShippingPhone')?.focus();
    return;
  }

  let addrVal = {
    address_type: 'new',
    province_code: null,
    province_name: null,
    district_code: null,
    district_name: null,
    ward_code: null,
    ward_name: null,
    street_detail: '',
    address: document.getElementById('editShippingAddress')?.value.trim() || ''
  };
  if (editShippingVnAddressSelector) {
    const check = editShippingVnAddressSelector.validate();
    if (!check.valid) {
      showToast(check.message || 'Vui lòng chọn đầy đủ địa chỉ nhận hàng!', 'error');
      if (check.firstInvalidEl && typeof check.firstInvalidEl.focus === 'function') {
        check.firstInvalidEl.focus();
      }
      return;
    }
    addrVal = editShippingVnAddressSelector.getValue();
  }

  const address = addrVal.address;
  if (!address) {
    showToast('Vui lòng điền đầy đủ địa chỉ nhận hàng!', 'error');
    return;
  }

  const summaryHtml = buildShippingConfirmSummaryHtml({
    fullName,
    phone,
    address,
    addressType: addrVal.address_type,
    note
  });

  await showStoreConfirm({
    title: `Cập nhật nhận hàng đơn #${orderCode}?`,
    message: 'Kiểm tra thông tin giao nhận mới của đơn hàng:',
    type: 'primary',
    extraHtml: summaryHtml,
    confirmText: 'Lưu cập nhật',
    cancelText: 'Quay lại',
    onConfirm: async () => {
      try {
        const verifyPhone = getOrderVerificationPhone(orderCode) || phone;
        const headers = { 'Content-Type': 'application/json' };
        if (currentToken) headers['Authorization'] = `Bearer ${currentToken}`;

        const json = await safeFetch(`/api/orders/${encodeURIComponent(orderCode)}/shipping-info`, {
          method: 'PUT',
          headers,
          body: JSON.stringify({
            fullName,
            phone,
            address,
            note,
            address_type: addrVal.address_type,
            addressType: addrVal.address_type,
            province_code: addrVal.province_code,
            province_name: addrVal.province_name,
            district_code: addrVal.district_code,
            district_name: addrVal.district_name,
            ward_code: addrVal.ward_code,
            ward_name: addrVal.ward_name,
            street_detail: addrVal.street_detail,
            verifyPhone
          })
        });

        if (json.success) {
          if (json.data && typeof upsertSharedOrder === 'function') upsertSharedOrder(json.data);
          if (typeof emitRealtimeSync === 'function') {
            emitRealtimeSync('ORDER_UPDATED', { orderCode, order: json.data });
          }
          closeModal('editOrderShippingModal');
          showToast(`Đã cập nhật thông tin nhận hàng mới thành công cho đơn #${orderCode}`, 'success');
          loadMyOrdersList(true);
        } else {
          const msg = json.message || 'Không thể cập nhật thông tin giao hàng';
          showToast(msg, 'error');
          throw new Error(msg);
        }
      } catch (err) {
        if (!err || !err.message || err.message.includes('Failed to fetch') || err.message.includes('Network')) {
          showToast('Lỗi cập nhật địa chỉ: ' + err.message, 'error');
        }
        throw err;
      }
    }
  });
}

// Chức năng 2: Khách hàng xác nhận đã nhận được kiện xe mô hình nguyên vẹn (Có hộp thoại xác nhận)
async function customerConfirmOrderReceived(orderCode) {
  await showStoreConfirm({
    title: `Xác nhận đã nhận đơn #${orderCode}?`,
    message: `Bạn xác nhận đã nhận được kiện hàng <strong>#${escapeHtml(orderCode)}</strong> nguyên vẹn từ SPX Express?<br><span style="font-size:12px; color:#059669; display:inline-block; margin-top:6px;"><i class="fa-solid fa-crown"></i> Đơn hàng sẽ hoàn tất và tự động cộng điểm tích lũy VIP vào tài khoản của bạn.</span>`,
    type: 'success',
    confirmText: 'Đã nhận được hàng',
    cancelText: 'Chưa nhận',
    onConfirm: async () => {
      try {
        const verifyPhone = getOrderVerificationPhone(orderCode);
        const headers = { 'Content-Type': 'application/json' };
        if (currentToken) headers['Authorization'] = `Bearer ${currentToken}`;

        const json = await safeFetch(`/api/orders/${encodeURIComponent(orderCode)}/confirm-received`, {
          method: 'PUT',
          headers,
          body: JSON.stringify({ verifyPhone })
        });

        if (json.success) {
          if (json.data) {
            acknowledgeExistingOrderStateSilently(Object.assign({}, json.data, { Status: 'DELIVERED', status: 'DELIVERED' }));
          } else {
            markOrderEventAsAcknowledged(orderCode, 'DELIVERED', '');
          }
          if (json.data && typeof upsertSharedOrder === 'function') upsertSharedOrder(json.data);
          if (typeof launchCollectorConfetti === 'function') launchCollectorConfetti();

          // Cập nhật ngay VIP (chỉ khi đơn đã DELIVERED); điểm thưởng tích lũy đồng bộ từ server
          const newDeliveredSpent = getCustomerDeliveredSpent();
          if (currentUser) {
            currentUser.deliveredSpent = newDeliveredSpent;
            currentUser.totalSpent = newDeliveredSpent;
            try { localStorage.setItem('minigt_user', JSON.stringify(currentUser)); } catch (_) {}
            updateUserHeaderUI();
          }
          if (currentToken) {
            safeFetch('/api/auth/me').then(meRes => {
              if (meRes && meRes.success && meRes.data && currentUser) {
                const srvPts = Math.max(0, Number(meRes.data.loyalty_points ?? meRes.data.points ?? 0));
                currentUser.loyalty_points = srvPts;
                currentUser.points = srvPts;
                try { localStorage.setItem('minigt_user', JSON.stringify(currentUser)); } catch (_) {}
                updateUserHeaderUI();
              }
            }).catch(() => {});
          }

          showToast(`Cảm ơn bạn đã xác nhận nhận hàng đơn #${orderCode}! Điểm tích lũy VIP đã được cộng ngay vào tài khoản!`, 'success', 6000);
          loadMyOrdersList(true);
        } else {
          showToast(json.message || 'Không thể xác nhận đã nhận hàng', 'error');
          throw new Error(json.message || 'Failed');
        }
      } catch (err) {
        showToast('Lỗi xác nhận nhận hàng: ' + err.message, 'error');
        throw err;
      }
    }
  });
}

// Chức năng 3: Mua lại các mẫu xe trong đơn hàng cũ
function reorderCustomerOrder(orderCode) {
  const ord = findOrderInCustomerMemory(orderCode);
  if (!ord || !Array.isArray(ord.items) || ord.items.length === 0) {
    showToast('Không tìm thấy danh sách sản phẩm của đơn hàng này để mua lại.', 'error');
    return;
  }

  let addedCount = 0;
  ord.items.forEach(it => {
    const pid = Number(it.ProductId || it.productId);
    const prod = allProducts.find(p => Number(p.ProductId || p.Id || p.id) === pid);
    const unitPrice = Number(prod?.Price || it.UnitPrice || it.unitPrice || 290000);
    const qty = Number(it.Quantity || it.quantity || 1);
    const existing = cart.find(c => Number(c.productId) === pid);

    if (existing) {
      existing.quantity += qty;
    } else {
      cart.push({
        productId: pid || Number(prod?.ProductId) || 1,
        name: prod?.Name || it.ProductName || it.name || 'Mô hình Mini GT 1:64',
        sku: prod?.Sku || it.Sku || it.sku || 'MGT-164',
        price: unitPrice,
        depositAmount: Number(prod?.DepositAmount || Math.round(unitPrice * 0.3)),
        imageUrl: prod?.ImageUrl || it.ImageUrl || it.image || 'image/hero-banner.jpg',
        isPreOrder: (prod?.Status || '') === 'pre_order',
        quantity: qty
      });
    }
    addedCount++;
  });

  saveCart();
  renderCartDrawer();
  closeModal('myOrdersModal');
  showToast(`Đã thêm ${addedCount} mẫu xe từ đơn #${orderCode} vào giỏ hàng!`, 'success');
  openCheckoutModal();
}

// Chức năng 4: In Phiếu Xác Nhận Đặt Cọc / Hóa Đơn Điện Tử Săn Xe Biên Hòa
function printCustomerOrderInvoice(orderCode) {
  const ord = findOrderInCustomerMemory(orderCode);
  if (!ord) {
    showToast('Không tìm thấy dữ liệu đơn hàng để in phiếu.', 'error');
    return;
  }
  const fin = computeCustomerOrderFinancials(ord);
  const trackingCode = ord.TrackingCode || ord.trackingCode || 'Đang cập nhật';
  const itemsHTML = (ord.items || []).map((it, idx) => {
    const pack = String(it.packagingOption || it.PackagingOption || it.packType || 'box').toUpperCase();
    const pSku = it.sku || it.Sku || '';
    const uPrice = Number(it.unitPrice ?? it.UnitPrice ?? it.price ?? 0);
    const qty = Number(it.quantity ?? it.Quantity ?? 1);
    return `
      <tr>
        <td style="padding:8px; border:1px solid #cbd5e1; text-align:center;">${idx + 1}</td>
        <td style="padding:8px; border:1px solid #cbd5e1;">
          <strong>${escapeHtml(it.productName || it.ProductName || it.name || 'Mô hình MINI GT 1:64')}</strong>
          <div style="font-size:11px; color:#64748b; margin-top:2px;">
            ${pSku ? `SKU: <strong>${escapeHtml(pSku)}</strong> • ` : ''}Quy cách: <strong>${pack === 'CARD' ? '🛡️ Thẻ Blister Card' : '📦 Hộp Giấy Box'}</strong>
          </div>
        </td>
        <td style="padding:8px; border:1px solid #cbd5e1; text-align:center;">${qty}</td>
        <td style="padding:8px; border:1px solid #cbd5e1; text-align:right;">${formatVND(uPrice)}</td>
        <td style="padding:8px; border:1px solid #cbd5e1; text-align:right; font-weight:700;">${formatVND(uPrice * qty)}</td>
      </tr>
    `;
  }).join('');

  const win = window.open('', '_blank', 'width=840,height=760');
  if (!win) {
    showToast('Trình duyệt đang chặn cửa sổ bật lên (Pop-up). Vui lòng cho phép để in hóa đơn!', 'error');
    return;
  }
  win.document.write(`
    <!DOCTYPE html>
    <html lang="vi">
    <head>
      <meta charset="UTF-8">
      <title>Phiếu Đơn Hàng #${escapeHtml(orderCode)} - Săn Xe Biên Hòa</title>
      <style>
        body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; color: #0f172a; padding: 28px; line-height: 1.5; margin: 0; }
        .header { display: flex; justify-content: space-between; border-bottom: 2.5px solid #dc2626; padding-bottom: 12px; margin-bottom: 18px; }
        table { width: 100%; border-collapse: collapse; margin: 14px 0; font-size: 13px; }
        .summary { margin-left: auto; width: 360px; font-size: 13px; line-height: 1.8; }
        .summary div { display: flex; justify-content: space-between; padding: 3px 0; }
        .box-highlight { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 10px 14px; margin-bottom: 14px; font-size: 12.5px; }
        @media print { .no-print { display: none; } body { padding: 0; } }
      </style>
    </head>
    <body>
      <div class="no-print" style="margin-bottom:16px; display:flex; justify-content:space-between; align-items:center;">
        <span style="font-size:12px; color:#64748b;">Hệ Thống Phân Phối &amp; Đặt Trước Mô Hình Tĩnh 1:64 Chính Hãng</span>
        <button onclick="window.print()" style="background:#dc2626; color:#fff; border:none; padding:8px 18px; border-radius:6px; font-weight:700; cursor:pointer;">🖨️ In Phiếu / Lưu PDF</button>
      </div>
      <div class="header">
        <div>
          <h2 style="margin:0; color:#dc2626; font-size:22px; font-weight:900;">SĂN XE BIÊN HÒA — MINI GT 1:64</h2>
          <div style="font-size:12px; color:#475569; margin-top:2px;">Showroom: 38/2 Võ Thị Sáu, P. Quyết Thắng, Biên Hòa, Đồng Nai</div>
          <div style="font-size:11.5px; color:#64748b;">Hotline / Zalo hỗ trợ: <strong>0981.903.400</strong></div>
        </div>
        <div style="text-align:right;">
          <div style="font-weight:800; font-size:16px; color:#0f172a;">${fin.isPartialDeposit ? 'PHIẾU XÁC NHẬN ĐẶT CỌC' : 'HÓA ĐƠN XÁC NHẬN ĐƠN HÀNG'}</div>
          <div style="font-family:monospace; font-size:15px; font-weight:900; color:#dc2626; margin-top:2px;">#${escapeHtml(orderCode)}</div>
          <div style="font-size:12px; color:#64748b; margin-top:2px;">Mã vận đơn SPX: <strong style="color:#0284c7;">${escapeHtml(trackingCode)}</strong></div>
        </div>
      </div>
      <div class="box-highlight">
        <div><strong>👤 Người nhận:</strong> ${escapeHtml(ord.FullName || ord.customer?.fullName || 'Khách hàng')} • <strong>📞 SĐT:</strong> ${escapeHtml(ord.Phone || ord.customer?.phone || '')}</div>
        <div><strong>📍 Địa chỉ nhận hàng:</strong> ${escapeHtml(ord.Address || ord.customer?.address || '')}</div>
        <div><strong>Hình thức:</strong> ${fin.isPartialDeposit ? 'Đặt cọc 30% giữ suất + COD còn lại' : (fin.isCOD ? 'Thanh toán Ship COD 100%' : 'Chuyển khoản VietQR 100% tiền hàng')} | <strong>Trạng thái:</strong> ${escapeHtml(ord.Status || ord.status || 'PENDING')}</div>
      </div>
      <table>
        <thead>
          <tr style="background:#f1f5f9;">
            <th style="padding:8px; border:1px solid #cbd5e1; width:35px; text-align:center;">STT</th>
            <th style="padding:8px; border:1px solid #cbd5e1; text-align:left;">Mẫu xe mô hình &amp; Quy cách</th>
            <th style="padding:8px; border:1px solid #cbd5e1; width:45px; text-align:center;">SL</th>
            <th style="padding:8px; border:1px solid #cbd5e1; width:110px; text-align:right;">Đơn giá</th>
            <th style="padding:8px; border:1px solid #cbd5e1; width:120px; text-align:right;">Thành tiền</th>
          </tr>
        </thead>
        <tbody>${itemsHTML}</tbody>
      </table>
      <div class="summary">
        <div><span>Tạm tính tiền xe:</span><strong>${formatVND(fin.subtotal)}</strong></div>
        ${fin.protectorFee > 0 ? `<div><span>Hộp bảo vệ Protector:</span><strong>+${formatVND(fin.protectorFee)}</strong></div>` : ''}
        ${fin.discountAmount > 0 ? `<div style="color:#16a34a;"><span>Giảm giá Voucher:</span><strong>-${formatVND(fin.discountAmount)}</strong></div>` : ''}
        <div style="border-top:1px dashed #cbd5e1; padding-top:4px;">
          <span>Tiền hàng trả cho Shop:</span>
          <strong>${formatVND(fin.productPayable)}</strong>
        </div>
        <div style="color:#0369a1;">
          <span>${String(ord.ShippingMethod || ord.shippingMethod || '').toUpperCase().includes('PICKUP') ? 'Nhận tại Showroom Biên Hòa:' : 'Phí vận chuyển SPX Express:'}</span>
          <strong>${fin.shippingFee > 0 ? formatVND(fin.shippingFee) : '0đ (Miễn phí)'}</strong>
        </div>
        <div style="border-top:1.5px solid #0f172a; font-size:14.5px; font-weight:800; padding-top:5px; margin-top:4px;">
          <span>TỔNG GIÁ TRỊ ĐƠN HÀNG:</span>
          <span style="color:#dc2626;">${formatVND(fin.total)}</span>
        </div>
        ${fin.paidToShopAmount > 0 ? `
          <div style="color:#2563eb; font-weight:700;">
            <span>${fin.isPartialDeposit ? 'Đã cọc 30% cho Shop:' : 'Đã chuyển 100% cho Shop:'}</span>
            <span>${formatVND(fin.paidToShopAmount)}</span>
          </div>
        ` : ''}
        <div style="background:#fff1f2; border:1px solid #fecdd3; border-radius:6px; padding:6px 8px; margin-top:6px; color:#be123c; font-weight:800;">
          <span>${String(ord.ShippingMethod || ord.shippingMethod || '').toUpperCase().includes('PICKUP') ? '🏪 Trả tại Showroom khi nhận xe:' : '🚚 Bưu tá SPX thu khi phát xe:'}</span>
          <span>${formatVND(fin.payableOnDelivery)}</span>
        </div>
      </div>
      <p style="margin-top:24px; font-size:11.5px; color:#64748b; text-align:center; border-top:1px dashed #cbd5e1; padding-top:12px;">
        🛡️ 100% mô hình nguyên seal chính hãng, bọc chống sốc 4 lớp. Cảm ơn quý khách đã tin tưởng sưu tầm tại Săn Xe Biên Hòa!
      </p>
    </body>
    </html>
  `);
  win.document.close();
}

// Chức năng 5: Hủy đơn hàng khi đang PENDING (Có hộp thoại xác nhận & chọn lý do mượt mà)
async function cancelMyOrder(orderCode) {
  const ord = findOrderInCustomerMemory(orderCode);
  const isPaidOrDep = ord && ['PAID', 'PARTIALLY_PAID'].includes(String(ord.PaymentStatus || ord.paymentStatus || '').toUpperCase());

  await showStoreConfirm({
    title: `Bạn có muốn hủy đơn hàng #${orderCode}?`,
    message: `Bạn có chắc chắn muốn hủy đơn hàng <strong>#${escapeHtml(orderCode)}</strong> không?${isPaidOrDep ? '<br><span style="font-size:12px; color:#dc2626; display:inline-block; margin-top:6px;"><i class="fa-solid fa-circle-info"></i> Đơn đã thanh toán/cọc: Shop sẽ chuyển sang Chờ hoàn tiền và liên hệ bạn qua Hotline/Zalo 0981.903.400.</span>' : ''}`,
    type: 'danger',
    confirmText: 'Đồng ý hủy đơn',
    cancelText: 'Giữ lại đơn',
    showInput: true,
    inputLabel: 'Lý do hủy đơn (tùy chọn)',
    inputPlaceholder: 'Nhập lý do hoặc chọn nhanh gợi ý bên trên...',
    inputDefaultValue: 'Khách hàng chủ động hủy đơn',
    presets: [
      'Đổi ý không mua nữa',
      'Muốn đổi mẫu xe khác',
      'Đặt nhầm thông tin / số lượng',
      'Muốn đổi hình thức thanh toán'
    ],
    onConfirm: async (reasonVal) => {
      const rawInput = String(reasonVal || '').trim() || 'Khách hàng chủ động hủy đơn';
      const finalReason = /^khách(\s+hàng)?/i.test(rawInput) ? rawInput : `Khách hàng hủy: ${rawInput}`;
      try {
        const verifyPhone = getOrderVerificationPhone(orderCode);
        const headers = { 'Content-Type': 'application/json' };
        if (currentToken) headers['Authorization'] = `Bearer ${currentToken}`;

        const json = await safeFetch(`/api/orders/${encodeURIComponent(orderCode)}/cancel`, {
          method: 'PUT',
          headers,
          body: JSON.stringify({ reason: finalReason, cancelReason: finalReason, verifyPhone })
        });

        if (json.success) {
          // Đánh dấu snapshot đã hủy bởi khách để polling không thông báo cảnh báo admin
          if (customerOrderStateSnapshot) {
            customerOrderStateSnapshot[orderCode] = { status: 'CANCELLED', tracking: '', cancelledByCustomer: true };
          }
          if (json.data && typeof upsertSharedOrder === 'function') upsertSharedOrder(json.data);

          // Yêu cầu: khi khách tự hủy đơn thì sản phẩm đó trong giỏ hàng mất luôn (đồng bộ giỏ hàng sạch)
          cart = [];
          saveCart();
          renderCartDrawer();
          updateCartBadge();

          if (typeof emitRealtimeSync === 'function') {
            emitRealtimeSync('ORDER_UPDATED', { orderCode, status: 'CANCELLED', cancelReason: finalReason, order: json.data, cancelledByCustomer: true });
          }
          showToast(`Đã hủy đơn hàng #${orderCode} thành công!`, 'success');
          loadMyOrdersList(true);
          // Đồng bộ lại ngay số lượng Đã bán thật & tồn kho sau khi hủy đơn
          if (typeof loadProducts === 'function') {
            loadProducts().catch(() => {});
          }
        } else {
          showToast(json.message || 'Không thể hủy đơn hàng', 'error');
          throw new Error(json.message || 'Failed');
        }
      } catch (err) {
        showToast('Lỗi khi hủy đơn hàng: ' + err.message, 'error');
        throw err;
      }
    }
  });
}

// Tra cứu vận đơn nhanh (Tracking Modal)
async function searchOrderTracking() {
  const query = document.getElementById('trackingInput')?.value.trim();
  const resultsContainer = document.getElementById('trackingResults');
  if (!query) {
    showToast('Vui lòng nhập Mã đơn hàng, Mã SPX hoặc Số điện thoại!', 'error');
    return;
  }

  if (resultsContainer) {
    resultsContainer.innerHTML = '<p style="text-align:center; padding:1rem; color:var(--color-gray-500);"><i class="fa-solid fa-spinner fa-spin"></i> Đang tra cứu dữ liệu từ hệ thống...</p>';
  }

  try {
    const json = await safeFetch(`/api/orders/track/${encodeURIComponent(query)}`);
    if (json.success && json.data && json.data.length > 0) {
      json.data.forEach(o => {
        const c = o.OrderCode || o.orderCode || o.code;
        rememberCustomerOrderCode(c);
        if (typeof upsertSharedOrder === 'function') upsertSharedOrder(o);
      });
      renderTrackingResults(json.data);
    } else {
      if (resultsContainer) {
        resultsContainer.innerHTML = `
          <div style="text-align:center; padding:2rem; color:var(--color-gray-500); background:#f8fafc; border-radius:12px; border:1px dashed #cbd5e1;">
            <p>Không tìm thấy đơn hàng nào khớp với "<strong>${escapeHtml(query)}</strong>".</p>
            <p style="font-size:12px; margin-top:4px;">Vui lòng kiểm tra lại mã đơn (dạng MGT-2026-XXXXX), mã SPX hoặc số điện thoại khi đặt hàng.</p>
          </div>
        `;
      }
    }
  } catch (e) {
    if (resultsContainer) {
      resultsContainer.innerHTML = `
        <div style="padding:1rem; background:#fef2f2; border:1px solid #fecaca; border-radius:var(--radius-md); font-size:12px; color:#991b1b;">
          <p><strong>Lỗi tra cứu:</strong> ${escapeHtml(e.message)}</p>
        </div>
      `;
    }
  }
}

function renderTrackingResults(orders) {
  const resultsContainer = document.getElementById('trackingResults');
  if (!resultsContainer) return;
  resultsContainer.innerHTML = orders.map(ord => buildUnifiedCustomerOrderCardHTML(ord)).join('');
  if (typeof restoreOpenCustomerQrPanels === 'function') {
    restoreOpenCustomerQrPanels();
  }
}

// =====================================================================
// HỆ THỐNG ĐỒNG BỘ REAL-TIME CHO KHÁCH HÀNG KHI ADMIN DUYỆT ĐƠN / LƯU MÃ SPX
// =====================================================================
function showCustomerOrderRealtimeBanner(orderCode, status, trackingCode, cancelReason, extraInfo = {}) {
  if (!orderCode) return;

  const normStatus = String(status || 'PENDING').toUpperCase();
  const normTk = String(trackingCode || '').trim();
  const isArrivedEvent = Boolean(extraInfo?.isStockArrived || extraInfo?.action === 'preorder-arrived') && normStatus !== 'DELIVERED' && normStatus !== 'CANCELLED';
  const canonicalEvent = isArrivedEvent
    ? 'PREORDER_ARRIVED'
    : (normStatus === 'DELIVERED'
        ? 'DELIVERED'
        : (normStatus === 'CANCELLED'
            ? 'CANCELLED'
            : (normTk ? 'TRACKING' : `STATUS_${normStatus}`)));
  const canonicalSubKey = isArrivedEvent ? 'ARRIVED' : (normTk && normStatus !== 'DELIVERED' && normStatus !== 'CANCELLED' ? normTk : '');
  const subKey = `${normTk}_${isArrivedEvent ? 'arrived' : ''}`;

  // Chống lặp thông báo triệt để: Nếu sự kiện này đã từng được hiển thị hoặc đã có từ trước thì KHÔNG BAO GIỜ HIỂN THỊ LẠI
  if (
    hasOrderEventBeenAcknowledged(orderCode, canonicalEvent, canonicalSubKey) ||
    hasOrderEventBeenAcknowledged(orderCode, normStatus, subKey) ||
    (normStatus === 'DELIVERED' && hasOrderEventBeenAcknowledged(orderCode, 'DELIVERED', '')) ||
    (isArrivedEvent && hasOrderEventBeenAcknowledged(orderCode, 'PREORDER_ARRIVED', 'ARRIVED'))
  ) {
    return;
  }
  markOrderEventAsAcknowledged(orderCode, canonicalEvent, canonicalSubKey);
  markOrderEventAsAcknowledged(orderCode, normStatus, subKey);
  if (normStatus === 'DELIVERED') {
    markOrderEventAsAcknowledged(orderCode, 'DELIVERED', '');
    markOrderEventAsAcknowledged(orderCode, 'PREORDER_ARRIVED', 'ARRIVED');
  }
  if (isArrivedEvent) {
    markOrderEventAsAcknowledged(orderCode, 'PREORDER_ARRIVED', 'ARRIVED');
  }

  const existing = document.getElementById('customerRealtimeOrderAlert');
  if (existing) existing.remove();

  const isDelivered = status === 'DELIVERED';
  const isCancelled = status === 'CANCELLED';
  const isCustomerCancel = cancelReason && (
    cancelReason.toLowerCase().includes('khách') ||
    cancelReason.toLowerCase().includes('chủ động') ||
    cancelReason.toLowerCase().includes('yêu cầu')
  );

  // Nếu là khách tự hủy đơn thì không hiện cảnh báo bị hủy bởi quản trị viên
  if (isCancelled && isCustomerCancel) return;

  // Nếu khách đang mở trực tiếp cửa sổ Thanh Toán (Checkout Modal), CHỈ CẬP NHẬT khi mã đơn đúng với activeStep4OrderCode
  if (document.getElementById('checkoutModal')?.classList.contains('active')) {
    if (activeStep4OrderCode && activeStep4OrderCode === orderCode) {
      if (typeof updateLiveStep4OrderStatus === 'function') {
        updateLiveStep4OrderStatus({
          code: orderCode,
          status: status || 'CONFIRMED',
          paymentStatus: isCancelled ? 'REFUND_PENDING' : (isDelivered ? 'PAID' : 'PARTIALLY_PAID'),
          trackingCode: trackingCode || null,
          cancelReason: cancelReason || null
        });
      }
      return;
    }
    if (isCancelled) return;
  }

  const banner = document.createElement('div');
  banner.id = 'customerRealtimeOrderAlert';

  if (isDelivered) {
    // 1. MÀN HÌNH CẢM ƠN & GIAO HÀNG THÀNH CÔNG (NỀN TRẮNG SANG TRỌNG, HIỆU ỨNG CONFETTI)
    if (typeof launchCollectorConfetti === 'function') launchCollectorConfetti();

    banner.style.cssText = 'position:fixed; top:82px; right:20px; z-index:999999; max-width:440px; background:#ffffff; color:#0f172a; border:2px solid #10b981; border-radius:16px; padding:16px; box-shadow:0 20px 45px -8px rgba(16,185,129,0.28), 0 4px 14px rgba(15,23,42,0.06); animation:toast-spring-in 0.4s cubic-bezier(0.16, 1.25, 0.35, 1) forwards; font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;';
    banner.innerHTML = `
      <div style="display:flex; align-items:flex-start; gap:12px; text-align:left;">
        <div style="width:44px; height:44px; border-radius:12px; background:#ecfdf5; color:#059669; display:flex; align-items:center; justify-content:center; font-size:22px; flex-shrink:0;">
          <i class="fa-solid fa-gift"></i>
        </div>
        <div style="flex:1;">
          <div style="font-size:11px; font-weight:800; color:#059669; text-transform:uppercase; letter-spacing:0.5px;">
            🎉 CẢM ƠN QUÝ KHÁCH • MINI GT BIÊN HÒA
          </div>
          <div style="font-size:14px; font-weight:800; color:#065f46; margin-top:2px; line-height:1.35;">
            ĐƠN HÀNG #${escapeHtml(orderCode)} ĐÃ GIAO THÀNH CÔNG!
          </div>
          <div style="margin-top:6px; font-size:12px; color:#334155; line-height:1.45; background:#f0fdf4; border:1px solid #bbf7d0; border-radius:8px; padding:8px 10px;">
            Đơn hàng đã được shipper SPX bàn giao nguyên seal đến bạn. Chân thành cảm ơn bạn đã tin tưởng sưu tầm mô hình tại Săn Xe Biên Hòa! Chúc bạn có những phút giây trưng bày mãn nhãn.
          </div>
          <div style="display:flex; gap:8px; margin-top:12px; flex-wrap:wrap;">
            <button type="button" onclick="document.getElementById('customerRealtimeOrderAlert')?.remove(); openMyOrdersModal();" style="background:#059669; color:#ffffff; border:none; border-radius:8px; padding:7px 14px; font-size:12px; font-weight:800; cursor:pointer; display:inline-flex; align-items:center; gap:5px; box-shadow:0 2px 6px rgba(5,150,105,0.3);">
              <i class="fa-solid fa-box-open"></i> Xem đơn hàng
            </button>
            <button type="button" onclick="document.getElementById('customerRealtimeOrderAlert')?.remove();" style="background:#f1f5f9; color:#475569; border:1px solid #cbd5e1; border-radius:8px; padding:7px 12px; font-size:12px; font-weight:600; cursor:pointer;">
              Đóng
            </button>
          </div>
        </div>
      </div>
    `;
  } else if (isCancelled) {
    // 2. MÀN HÌNH ĐƠN BỊ HỦY (NỀN TRẮNG SẠCH SẼ, VIỀN ĐỎ RÕ RÀNG)
    banner.style.cssText = 'position:fixed; top:82px; right:20px; z-index:999999; max-width:440px; background:#ffffff; color:#0f172a; border:2px solid #ef4444; border-radius:16px; padding:16px; box-shadow:0 20px 45px -8px rgba(239,68,68,0.24), 0 4px 14px rgba(15,23,42,0.06); animation:toast-spring-in 0.4s cubic-bezier(0.16, 1.25, 0.35, 1) forwards; font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;';
    banner.innerHTML = `
      <div style="display:flex; align-items:flex-start; gap:12px; text-align:left;">
        <div style="width:44px; height:44px; border-radius:12px; background:#fef2f2; color:#dc2626; display:flex; align-items:center; justify-content:center; font-size:22px; flex-shrink:0;">
          <i class="fa-solid fa-circle-xmark"></i>
        </div>
        <div style="flex:1;">
          <div style="font-size:11px; font-weight:800; color:#dc2626; text-transform:uppercase; letter-spacing:0.5px;">
            ⚠️ THÔNG BÁO TỪ QUẢN TRỊ VIÊN
          </div>
          <div style="font-size:14px; font-weight:800; color:#b91c1c; margin-top:2px;">
            ĐƠN HÀNG #${escapeHtml(orderCode)} ĐÃ BỊ HỦY
          </div>
          <div style="margin-top:6px; background:#fef2f2; border:1px solid #fee2e2; border-radius:8px; padding:8px 10px; font-size:12px; color:#374151;">
            <strong>Lý do hủy đơn:</strong> <span style="color:#dc2626; font-weight:700;">${escapeHtml(cancelReason || 'Admin đã xử lý hủy đơn')}</span>
          </div>
          <div style="margin-top:8px; font-size:11.5px; color:#4b5563; line-height:1.45;">
            Quý khách vui lòng liên hệ Hotline / Zalo: <strong style="color:#dc2626;">0981.903.400</strong> để được hỗ trợ tốt nhất.
          </div>
          <div style="display:flex; gap:8px; margin-top:12px; flex-wrap:wrap;">
            <a href="tel:0981903400" style="background:#dc2626; color:#ffffff; border:none; border-radius:8px; padding:7px 12px; font-size:11.5px; font-weight:700; text-decoration:none; display:inline-flex; align-items:center; gap:4px;">
              <i class="fa-solid fa-phone"></i> Gọi 0981.903.400
            </a>
            <a href="https://zalo.me/0981903400" target="_blank" style="background:#ffffff; color:#0284c7; border:1px solid #0284c7; border-radius:8px; padding:7px 12px; font-size:11.5px; font-weight:700; text-decoration:none; display:inline-flex; align-items:center; gap:4px;">
              <i class="fa-solid fa-comments"></i> Nhắn Zalo
            </a>
            <button type="button" onclick="document.getElementById('customerRealtimeOrderAlert')?.remove(); openMyOrdersModal();" style="background:#f1f5f9; color:#475569; border:1px solid #cbd5e1; border-radius:8px; padding:7px 10px; font-size:11.5px; font-weight:600; cursor:pointer;">
              Chi tiết
            </button>
            <button type="button" onclick="document.getElementById('customerRealtimeOrderAlert')?.remove();" style="background:#ffffff; color:#94a3b8; border:1px solid #e2e8f0; border-radius:8px; padding:7px 8px; font-size:11.5px; cursor:pointer;">
              Đóng
            </button>
          </div>
        </div>
      </div>
    `;
  } else {
    // 3. THÔNG BÁO CẬP NHẬT TRẠNG THÁI / DÁN MÃ SPX / BÁO HÀNG VỀ (NỀN TRẮNG HIỆN ĐẠI)
    const isSpx = Boolean(trackingCode);
    const isStockArrived = Boolean(extraInfo?.isStockArrived || extraInfo?.action === 'preorder-arrived');
    const borderColor = isStockArrived ? '#10b981' : (isSpx ? '#ea580c' : '#2563eb');
    const iconBg = isStockArrived ? '#ecfdf5' : (isSpx ? '#fff7ed' : '#eff6ff');
    const iconColor = isStockArrived ? '#059669' : (isSpx ? '#ea580c' : '#2563eb');
    const kickerColor = isStockArrived ? '#047857' : (isSpx ? '#c2410c' : '#1d4ed8');

    let statusText = 'Đã được duyệt bởi Admin';
    if (isStockArrived) {
      statusText = 'Hàng pre-order đã về kho Biên Hòa! Chuẩn bị gửi SPX Express';
    } else if (status === 'PREPARING') {
      statusText = 'Đang đóng gói 4 lớp xốp khí chống sốc';
    } else if (status === 'SHIPPING') {
      statusText = 'Đang trên đường vận chuyển SPX Express';
    } else if (status === 'CONFIRMED') {
      statusText = 'Đã được Quản trị viên duyệt xác nhận';
    }

    showToast(isStockArrived ? `Đơn #${orderCode}: Lô hàng pre-order đã về kho Biên Hòa!` : (isSpx ? `Đơn #${orderCode} đã có mã SPX: ${trackingCode}` : `Đơn #${orderCode}: ${statusText}`), 'info', 'Cập Nhật Đơn Hàng');

    banner.style.cssText = `position:fixed; top:82px; right:20px; z-index:999999; max-width:440px; background:#ffffff; color:#0f172a; border:2px solid ${borderColor}; border-radius:16px; padding:16px; box-shadow:0 20px 45px -8px rgba(15,23,42,0.18), 0 4px 14px rgba(15,23,42,0.06); animation:toast-spring-in 0.4s cubic-bezier(0.16, 1.25, 0.35, 1) forwards; font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;`;
    banner.innerHTML = `
      <div style="display:flex; align-items:flex-start; gap:12px; text-align:left;">
        <div style="width:44px; height:44px; border-radius:12px; background:${iconBg}; color:${iconColor}; display:flex; align-items:center; justify-content:center; font-size:20px; flex-shrink:0;">
          <i class="fa-solid ${isStockArrived ? 'fa-boxes-packing' : (isSpx ? 'fa-truck-fast' : 'fa-circle-check')}"></i>
        </div>
        <div style="flex:1;">
          <div style="font-size:11px; font-weight:800; color:${kickerColor}; text-transform:uppercase; letter-spacing:0.5px;">
            ${isStockArrived ? '<i class="fa-solid fa-boxes-packing" style="margin-right:3px;"></i> HÀNG ĐÃ VỀ KHO • MINI GT BIÊN HÒA' : '<i class="fa-solid fa-bell" style="margin-right:3px;"></i> CẬP NHẬT ĐƠN HÀNG • MINI GT BIÊN HÒA'}
          </div>
          <div style="font-size:14px; font-weight:800; color:#0f172a; margin-top:2px;">
            ${isStockArrived ? `LÔ HÀNG PRE-ORDER #${escapeHtml(orderCode)} ĐÃ VỀ KHO!` : (isSpx ? `ĐƠN HÀNG #${escapeHtml(orderCode)} ĐÃ XUẤT MÃ SPX` : `ĐƠN HÀNG #${escapeHtml(orderCode)}: ${statusText}`)}
          </div>
          ${isSpx ? `
            <div style="margin-top:6px; background:#fff7ed; border:1px solid #fed7aa; border-radius:8px; padding:8px 10px; display:flex; align-items:center; justify-content:space-between; gap:8px;">
              <span style="font-family:monospace; font-size:13px; font-weight:800; color:#ea580c;">${escapeHtml(trackingCode)}</span>
              <button type="button" onclick="copyToClipboard('${escapeHtml(trackingCode)}', 'Đã sao chép mã SPX: ${escapeHtml(trackingCode)}')" style="background:#ea580c; color:#fff; border:none; border-radius:6px; padding:4px 9px; font-size:11px; font-weight:700; cursor:pointer;">Sao chép</button>
            </div>
          ` : `
            <div style="margin-top:6px; font-size:12px; color:#475569; line-height:1.45;">
              Trạng thái đơn hàng của bạn đã được Admin cập nhật sang: <strong style="color:${isStockArrived ? '#059669' : '#2563eb'};">${escapeHtml(statusText)}</strong>.
            </div>
          `}
          <div style="display:flex; gap:8px; margin-top:12px; flex-wrap:wrap;">
            <button type="button" onclick="document.getElementById('customerRealtimeOrderAlert')?.remove(); openMyOrdersModal();" style="background:${isStockArrived ? '#059669' : '#2563eb'}; color:#fff; border:none; border-radius:8px; padding:7px 14px; font-size:12px; font-weight:800; cursor:pointer; display:inline-flex; align-items:center; gap:5px;">
              <i class="fa-solid fa-list-check"></i> Xem chi tiết đơn
            </button>
            <button type="button" onclick="document.getElementById('customerRealtimeOrderAlert')?.remove();" style="background:#f1f5f9; color:#475569; border:1px solid #cbd5e1; border-radius:8px; padding:7px 12px; font-size:12px; font-weight:600; cursor:pointer;">
              Đóng
            </button>
          </div>
        </div>
      </div>
    `;
  }

  document.body.appendChild(banner);
  setTimeout(() => {
    if (banner && banner.parentNode) banner.remove();
  }, 15000);
}

function initCustomerRealtimeOrderWatcher() {
  // Hydrate ngay danh sách đơn & thông báo hiện có khi vừa mở trang để ghi nhận trạng thái cũ, chống phát lại thông báo cũ
  const initialCodes = getSavedCustomerOrderCodes();
  if (initialCodes.length > 0 || currentToken) {
    fetchCustomerOrdersUnified({ isInitialHydration: true }).catch(() => {});
  }
  if (isCustomerAuthenticated() && typeof fetchCustomerNotificationsFromDb === 'function') {
    fetchCustomerNotificationsFromDb().catch(() => {});
  }

  // 1. Lắng nghe sự kiện tức thì từ BroadcastChannel / localStorage khi Admin bấm Duyệt, Lưu mã SPX, hoặc Thiết bị khác đồng bộ
  let _custLoadProdsTimer = null;
  function scheduleCustomerProductsReload() {
    if (_custLoadProdsTimer) clearTimeout(_custLoadProdsTimer);
    _custLoadProdsTimer = setTimeout(() => {
      if (typeof loadProducts === 'function') {
        loadProducts().catch(() => {});
      }
    }, 300);
  }

  let _isCustomerPollInFlight = false;
  let _lastTrackedNotifSig = '';

  async function runCustomerRealtimeSyncCycle(reason = 'poll') {
    if (_isCustomerPollInFlight) return;
    if (document.getElementById('storeConfirmModal')?.classList.contains('active')) return;
    const codes = getSavedCustomerOrderCodes();
    const isAuth = isCustomerAuthenticated();
    if (codes.length === 0 && !isAuth) return;

    _isCustomerPollInFlight = true;
    try {
      // A. Đồng bộ thông báo từ DB cho tài khoản đã đăng nhập
      let notifChanged = false;
      if (isAuth && typeof fetchCustomerNotificationsFromDb === 'function') {
        const notifData = await fetchCustomerNotificationsFromDb();
        if (notifData) {
          const sig = `${notifData.unreadCount || 0}:${(notifData.notifications || []).slice(0, 3).map(n => `${n.id}:${n.isRead}`).join(',')}`;
          if (_lastTrackedNotifSig && sig !== _lastTrackedNotifSig) {
            notifChanged = true;
          }
          _lastTrackedNotifSig = sig;
        }
      }

      // B. Đồng bộ giỏ hàng / wishlist đa thiết bị khi tab mở hoặc quay lại focus
      if (isAuth && typeof pullAccountStateFromCloud === 'function' && (reason === 'visibility' || reason === 'focus' || reason === 'online' || reason === 'broadcast' || !document.hidden)) {
        pullAccountStateFromCloud(reason === 'broadcast').catch(() => {});
      }

      // C. Chỉ làm mới đơn hàng khi đang mở modal, có thông báo thay đổi, có sự kiện ngoài poll, hoặc chưa hydrate lần đầu
      const myOrdersOpen = Boolean(document.getElementById('myOrdersModal')?.classList.contains('active'));
      const trackingOpen = Boolean(document.getElementById('trackingModal')?.classList.contains('active'));
      const curHydrateKey = currentUser ? `u:${currentUser.userId || currentUser.id || currentUser.email}` : 'guest';
      const shouldFetchOrders = myOrdersOpen || trackingOpen || notifChanged || reason !== 'poll' || _customerOrdersLiveHydratedUserKey !== curHydrateKey;
      if (shouldFetchOrders) {
        const prevSnap = { ...customerOrderStateSnapshot };
        const isFirstRun = Object.keys(prevSnap).length === 0 || _customerOrdersLiveHydratedUserKey !== curHydrateKey;
        const orders = await fetchCustomerOrdersUnified({ requireLiveApi: true, silent: reason === 'poll' });
        if (Array.isArray(orders)) {
          myOrdersCache = orders;
          const nowSyncMs = Date.now();

          orders.forEach(o => {
            const c = o.OrderCode || o.orderCode || o.code;
            if (!c) return;
            const st = String(o.Status || o.status || 'PENDING').toUpperCase();
            const tk = String(o.TrackingCode || o.trackingCode || '').trim();
            const old = prevSnap[c];
            const isCustCancel = String(o.CancelReason || o.cancelReason || '').toLowerCase().includes('khách');
            const isNotified = Boolean(o.PreOrderNotified || o.preOrderNotified || o.isStockArrived) || ['PREPARING', 'SHIPPING', 'DELIVERED'].includes(st);
            const wasPre = Boolean(o.wasPreOrder || o.hasPreOrder || o.HasPreOrder);

            if (!old || isFirstRun) {
              acknowledgeExistingOrderStateSilently(o);
              return;
            }

            const newlyDelivered = st === 'DELIVERED' && old.status !== 'DELIVERED';
            const newlyApproved = ['CONFIRMED', 'PREPARING', 'SHIPPING'].includes(st) && old.status === 'PENDING';
            const newlyTracked = Boolean(tk) && tk !== old.tracking && st !== 'DELIVERED' && st !== 'CANCELLED';
            const newlyCancelled = st === 'CANCELLED' && old.status !== 'CANCELLED' && !old.cancelledByCustomer && !isCustCancel;
            const newlyArrived = wasPre && isNotified && !old.isStockArrived && !['SHIPPING', 'DELIVERED', 'CANCELLED'].includes(st);

            if (newlyDelivered && currentUser) {
              const recalculatedSpent = typeof getCustomerDeliveredSpent === 'function' ? getCustomerDeliveredSpent() : 0;
              if (recalculatedSpent > 0) {
                currentUser.deliveredSpent = recalculatedSpent;
                currentUser.totalSpent = recalculatedSpent;
                try { localStorage.setItem('minigt_user', JSON.stringify(currentUser)); } catch (_) {}
              }
              if (currentToken) {
                safeFetch('/api/auth/me').then(meRes => {
                  if (meRes && meRes.success && meRes.data && currentUser) {
                    const srvPts = Math.max(0, Number(meRes.data.loyalty_points ?? meRes.data.points ?? 0));
                    currentUser.loyalty_points = srvPts;
                    currentUser.points = srvPts;
                    try { localStorage.setItem('minigt_user', JSON.stringify(currentUser)); } catch (_) {}
                    if (typeof updateUserHeaderUI === 'function') updateUserHeaderUI();
                  }
                }).catch(() => {});
              }
              if (typeof updateUserHeaderUI === 'function') updateUserHeaderUI();
            }

            if (newlyDelivered || newlyApproved || newlyTracked || newlyCancelled || newlyArrived) {
              showCustomerOrderRealtimeBanner(c, st, tk, o.CancelReason || o.cancelReason, { isStockArrived: newlyArrived });
            }

            customerOrderStateSnapshot[c] = {
              status: st,
              tracking: tk,
              isStockArrived: isNotified || Boolean(old.isStockArrived),
              cancelledByCustomer: old.cancelledByCustomer || isCustCancel,
              hydrated: true
            };
          });

          if (myOrdersOpen) {
            const container = document.getElementById('myOrdersModalContent');
            if (container && document.activeElement?.id !== 'myOrdersSearchInput') {
              const newSnapshot = computeOrdersRenderSnapshot(orders);
              if (newSnapshot !== window._lastMyOrdersRenderSnapshot) {
                window._lastMyOrdersRenderSnapshot = newSnapshot;
                renderMyOrdersCenterUI(container);
              } else if (typeof restoreOpenCustomerQrPanels === 'function') {
                restoreOpenCustomerQrPanels();
              }
            }
          }
        }
      }
    } catch (_) {
    } finally {
      _isCustomerPollInFlight = false;
    }
  }

  window.addEventListener('minigt:realtime', (ev) => {
    const detail = ev.detail || {};
    const isSelfOrigin = Boolean(detail.sourceTabId && typeof api !== 'undefined' && api.TAB_INSTANCE_ID && detail.sourceTabId === api.TAB_INSTANCE_ID);
    if (detail.type === 'ACCOUNT_STATE_SYNCED' && !isSelfOrigin) {
      if (isCustomerAuthenticated() && typeof pullAccountStateFromCloud === 'function') {
        pullAccountStateFromCloud(true).catch(() => {});
      }
      return;
    }
    if (detail.type === 'CUSTOMER_NOTIFICATIONS_UPDATED' && !isSelfOrigin) {
      if (isCustomerAuthenticated() && typeof fetchCustomerNotificationsFromDb === 'function') {
        fetchCustomerNotificationsFromDb().catch(() => {});
      }
      return;
    }
    if (detail.type === 'ORDER_UPDATED' || detail.type === 'ORDER_CREATED') {
      const payload = detail.payload || {};
      const orderObj = payload.order || payload;
      const code = payload.orderCode || orderObj?.OrderCode || orderObj?.orderCode || orderObj?.code;
      const newStatus = String(payload.status || orderObj?.Status || orderObj?.status || '').toUpperCase();
      const newTracking = String(payload.trackingCode || orderObj?.TrackingCode || orderObj?.trackingCode || '').trim();
      const cancelReason = payload.cancelReason || orderObj?.CancelReason || orderObj?.cancelReason || null;

      if (code) {
        const myCodes = getSavedCustomerOrderCodes();
        const isMyOrder = myCodes.includes(code) || (activeStep4OrderCode && activeStep4OrderCode === code);
        if (isMyOrder && detail.type === 'ORDER_UPDATED') {
          if (payload.cancelledByCustomer) {
            customerOrderStateSnapshot[code] = { status: newStatus, tracking: newTracking, isStockArrived: false, cancelledByCustomer: true };
            return;
          }
          const prev = customerOrderStateSnapshot[code];
          const isCustCancel = String(cancelReason || '').toLowerCase().includes('khách');
          const nowArrived = Boolean(payload.isStockArrived || payload.action === 'preorder-arrived' || orderObj?.isStockArrived || orderObj?.preOrderNotified || orderObj?.PreOrderNotified);

          if (!prev || !prev.status || _customerOrdersLiveHydratedUserKey !== (currentUser ? `u:${currentUser.userId || currentUser.id || currentUser.email}` : 'guest')) {
            acknowledgeExistingOrderStateSilently(Object.assign({}, orderObj || {}, {
              OrderCode: code,
              Status: newStatus,
              TrackingCode: newTracking,
              PreOrderNotified: nowArrived,
              CancelReason: cancelReason
            }));
            return;
          }

          const newlyDelivered = newStatus === 'DELIVERED' && prev.status !== 'DELIVERED';
          const newlyApproved = ['CONFIRMED', 'PREPARING', 'SHIPPING'].includes(newStatus) && prev.status === 'PENDING';
          const newlyTracked = Boolean(newTracking) && newTracking !== prev.tracking;
          const newlyCancelled = newStatus === 'CANCELLED' && prev.status !== 'CANCELLED' && !prev.cancelledByCustomer && !isCustCancel;
          const isPreOrderArrived = Boolean(
            (payload.action === 'preorder-arrived' || (nowArrived && !prev.isStockArrived)) &&
            !['SHIPPING', 'DELIVERED', 'CANCELLED'].includes(newStatus)
          );

          customerOrderStateSnapshot[code] = {
            status: newStatus || prev.status,
            tracking: newTracking || prev.tracking,
            isStockArrived: nowArrived || Boolean(prev.isStockArrived),
            cancelledByCustomer: prev.cancelledByCustomer || isCustCancel
          };

          if (newlyDelivered && currentUser) {
            if (orderObj && typeof upsertSharedOrder === 'function') upsertSharedOrder(orderObj);
            const recalculatedSpent = typeof getCustomerDeliveredSpent === 'function' ? getCustomerDeliveredSpent() : 0;
            if (recalculatedSpent > 0) {
              currentUser.deliveredSpent = recalculatedSpent;
              currentUser.totalSpent = recalculatedSpent;
              try { localStorage.setItem('minigt_user', JSON.stringify(currentUser)); } catch (_) {}
            }
            updateUserHeaderUI();
          }

          if (newlyDelivered || newlyApproved || newlyTracked || newlyCancelled || isPreOrderArrived) {
            showCustomerOrderRealtimeBanner(code, newStatus, newTracking, cancelReason, {
              isStockArrived: isPreOrderArrived,
              action: payload.action
            });
          }
        }
      }

      if (!isSelfOrigin && document.getElementById('myOrdersModal')?.classList.contains('active')) {
        loadMyOrdersList(true);
      }
      if (!isSelfOrigin && isCustomerAuthenticated() && typeof fetchCustomerNotificationsFromDb === 'function') {
        fetchCustomerNotificationsFromDb().catch(() => {});
      }
      if (!isSelfOrigin && document.getElementById('checkoutModal')?.classList.contains('active') && activeStep4OrderCode) {
        if (!code || activeStep4OrderCode === code) {
          safeFetch(`/api/orders/check-status/${encodeURIComponent(activeStep4OrderCode)}`).then(res => {
            if (res && res.success && res.data && typeof updateLiveStep4OrderStatus === 'function') {
              updateLiveStep4OrderStatus(res.data);
            }
          }).catch(() => {});
        }
      }
    }

    if (detail.type === 'SETTINGS_UPDATED' || detail.type === 'APPEARANCE_UPDATED') {
      if (detail.payload?.store_theme_config || detail.payload?.store_menu_config || detail.payload?.hero_banners_config) {
        storeSettings = Object.assign(storeSettings, detail.payload);
        applyStoreSettingsUI();
      } else if (typeof loadStoreSettings === 'function') {
        loadStoreSettings();
      }
    }
    if (detail.type === 'ADS_UPDATED') {
      if (typeof initStoreSequentialAds === 'function') initStoreSequentialAds();
    }
    if (detail.type === 'PRODUCTS_UPDATED') {
      if (!isSelfOrigin) scheduleCustomerProductsReload();
    }
    if (detail.type === 'ORDERS_UPDATED') {
      if (!isSelfOrigin && document.getElementById('myOrdersModal')?.classList.contains('active')) {
        loadMyOrdersList(true);
      }
      if (!isSelfOrigin) scheduleCustomerProductsReload();
    }
    if (detail.type === 'ORDER_UPDATED' || detail.type === 'ORDER_CREATED') {
      if (!isSelfOrigin) scheduleCustomerProductsReload();
    }
  });

  // 2. Adaptive Polling Loop (tạm dừng hoàn toàn khi ẩn tab, đồng bộ tức thì khi quay lại tab)
  if (customerOrderRealtimeTimer) clearTimeout(customerOrderRealtimeTimer);
  let _lastWakeSyncAt = 0;
  function runWakeSyncWithCooldown(reason) {
    const now = Date.now();
    if (now - _lastWakeSyncAt < 4500) return;
    _lastWakeSyncAt = now;
    runCustomerRealtimeSyncCycle(reason);
  }
  function scheduleNextCustomerWatcherTick() {
    if (customerOrderRealtimeTimer) clearTimeout(customerOrderRealtimeTimer);
    customerOrderRealtimeTimer = null;
    if (typeof document !== 'undefined' && document.hidden) return;
    customerOrderRealtimeTimer = setTimeout(async () => {
      if (typeof document === 'undefined' || !document.hidden) {
        await runCustomerRealtimeSyncCycle('poll');
      }
      scheduleNextCustomerWatcherTick();
    }, 30000);
  }
  scheduleNextCustomerWatcherTick();

  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) {
      runWakeSyncWithCooldown('visibility');
    }
    scheduleNextCustomerWatcherTick();
  });
  window.addEventListener('focus', () => {
    runWakeSyncWithCooldown('focus');
  });
  window.addEventListener('online', () => {
    runWakeSyncWithCooldown('online');
  });
}


// =====================================================================
// 14. TÌM KIẾM SẢN PHẨM REAL-TIME THÔNG MINH (MULTI-TOKEN, BỎ DẤU & KHỚP SKU CHUẨN XÁC)
// =====================================================================
function setupSearch() {
  const input = document.getElementById('headerSearchInput');
  const dropdown = document.getElementById('searchResultsDropdown');
  if (!input || !dropdown) return;

  const performLiveSearch = () => {
    const rawVal = input.value.trim();
    if (rawVal.length < 1) {
      dropdown.classList.remove('active');
      return;
    }

    const isEn = typeof currentSiteLang !== 'undefined' && currentSiteLang === 'en';
    const prods = (Array.isArray(allProducts) && allProducts.length > 0) ? allProducts : FALLBACK_PRODUCTS;
    const allMatches = prods.filter(p => isProductSearchMatch(p, rawVal));
    const matched = allMatches.slice(0, 8);

    if (matched.length === 0) {
      dropdown.innerHTML = `
        <div class="search-dropdown-empty">
          <i class="fa-solid fa-magnifying-glass" style="font-size:24px; color:#cbd5e1; margin-bottom:8px;"></i>
          <div style="font-weight:700; color:var(--color-navy, #0f172a); margin-bottom:4px;">${isEn ? 'No models found for "' + escapeHtml(rawVal) + '"' : 'Không tìm thấy mô hình nào khớp với "' + escapeHtml(rawVal) + '"'}</div>
          <div style="font-size:12px; color:var(--text-muted, #64748b); margin-bottom:12px;">${isEn ? 'Try popular keywords:' : 'Gợi ý từ khóa tìm kiếm nhanh:'}</div>
          <div class="search-quick-tags" style="justify-content:center;">
            <span class="search-quick-tag" onclick="quickFillSearch('LBWK')">LB★WORKS</span>
            <span class="search-quick-tag" onclick="quickFillSearch('Rexy')">Rexy #80</span>
            <span class="search-quick-tag" onclick="quickFillSearch('F1 Las Vegas')">F1 Las Vegas</span>
            <span class="search-quick-tag" onclick="quickFillSearch('Scania')">Xe tải Scania</span>
            <span class="search-quick-tag" onclick="quickFillSearch('Lotus 78')">Lotus 78</span>
            <span class="search-quick-tag" onclick="quickFillSearch('Temerario')">Temerario</span>
          </div>
        </div>
      `;
    } else {
      dropdown.innerHTML = matched.map(p => {
        const pId = p.ProductId || p.id;
        const pSku = p.Sku || p.sku || 'MGT';
        const pName = p.Name || p.name || 'MINI GT 1:64';
        const pImg = getProductGalleryImages(p)[0] || 'image/hero-banner.jpg';
        const pricing = getProductBoxCardPricing(p);
        const soldCount = getProductRealSoldCount(p);
        const st = String(p.Status || p.status || 'in_stock').toLowerCase();
        const isPre = st === 'pre_order';
        const isSoldOut = st === 'sold_out' || (typeof p.Stock === 'number' && p.Stock <= 0 && !isPre);

        let statusBadge = '';
        if (isSoldOut) {
          statusBadge = `<span class="search-result-status status-soldout">${isEn ? 'Sold Out' : 'Hết hàng'}</span>`;
        } else if (isPre) {
          statusBadge = `<span class="search-result-status status-preorder"><i class="fa-solid fa-fire"></i> Pre-Order</span>`;
        } else {
          statusBadge = `<span class="search-result-status status-instock"><i class="fa-solid fa-circle-check"></i> ${isEn ? 'In Stock' : 'Sẵn kho'}</span>`;
        }

        const mainPrice = (pricing.packagingType === 'card_only') ? pricing.finalPriceCard : pricing.finalPriceBox;
        const showCardPrice = pricing.packagingType === 'both' && pricing.priceCard > 0 && pricing.priceCard !== pricing.priceBox;

        return `
          <div class="search-result-item" onclick="openQuickView(${pId}); document.getElementById('searchResultsDropdown').classList.remove('active');">
            <img class="search-result-thumb" src="${escapeHtml(pImg)}" alt="${escapeHtml(pName)}" onerror="this.onerror=null; this.src='image/hero-banner.jpg';">
            <div class="search-result-info">
              <div class="search-result-header">
                <span class="search-result-sku">#${escapeHtml(pSku)}</span>
                ${statusBadge}
              </div>
              <div class="search-result-title" title="${escapeHtml(pName)}">${escapeHtml(pName)}</div>
              <div class="search-result-bottom">
                <span class="search-result-price">${formatVND(mainPrice)}</span>
                ${showCardPrice ? `<span class="search-result-card-price">Card: ${formatVND(pricing.finalPriceCard)}</span>` : ''}
                <span class="card-sold-badge ${soldCount > 0 ? 'has-sales' : 'zero-sales'}">${isEn ? `Sold ${soldCount}` : `Đã bán ${soldCount}`}</span>
              </div>
            </div>
            <div class="search-result-arrow"><i class="fa-solid fa-chevron-right"></i></div>
          </div>
        `;
      }).join('') + `
        <div class="search-dropdown-footer" onclick="applySearchToCatalog('${escapeHtml(rawVal)}');">
          <span><i class="fa-solid fa-magnifying-glass"></i> ${isEn ? `View all ${allMatches.length} models in Catalogue` : `Xem toàn bộ ${allMatches.length} mô hình trong Catalogue`}</span>
          <i class="fa-solid fa-arrow-right"></i>
        </div>
      `;
    }

    dropdown.classList.add('active');
  };

  input.addEventListener('input', performLiveSearch);
  input.addEventListener('focus', () => {
    if (input.value.trim().length >= 1) performLiveSearch();
  });

  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      submitHeaderSearch();
    }
  });

  document.addEventListener('click', (e) => {
    if (!input.contains(e.target) && !dropdown.contains(e.target)) {
      dropdown.classList.remove('active');
    }
  });

  // Hiệu ứng chữ chuyển động gõ (Typewriter animation) cho ô tìm kiếm
  initSearchTypewriter(input);
}

function initSearchTypewriter(input) {
  if (!input) return;

  // Trên điện thoại / thiết bị cảm ứng: tắt vòng lặp gõ chữ liên tục mỗi 35-65ms trên thanh Header dính để cuộn trang mượt 60fps không lag!
  const isTouchOrMobile = window.innerWidth <= 768 || (window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
  if (isTouchOrMobile) {
    const isEn = typeof currentSiteLang !== 'undefined' && currentSiteLang === 'en';
    input.setAttribute('placeholder', isEn ? 'Search SKU, model...' : 'Tìm tên xe, mã MGT...');
    return;
  }

  const phrasesVi = [
    'Tìm tên xe, mã MGT...',
    'Tìm Rexy #80, Roxy...',
    'Tìm S15 LBWK, GT3...',
    'Tìm xe đua F1, Chase...',
    'Tìm Pop Race 1:64...'
  ];

  const phrasesEn = [
    'Search SKU, model...',
    'Search Rexy #80, GT3...',
    'Search S15 LBWK, F1...',
    'Search Pop Race 1:64...'
  ];

  let phraseIdx = 0;
  let charIdx = 0;
  let isDeleting = false;
  let isPaused = false;
  let timer = null;

  input.addEventListener('focus', () => {
    isPaused = true;
    const isEn = typeof currentSiteLang !== 'undefined' && currentSiteLang === 'en';
    input.setAttribute('placeholder', isEn ? 'Search by model, SKU, brand...' : 'Tìm theo tên xe, SKU, hãng...');
  });

  input.addEventListener('blur', () => {
    if (!input.value.trim()) {
      isPaused = false;
      charIdx = 0;
      isDeleting = false;
      clearTimeout(timer);
      timer = setTimeout(tick, 300);
    }
  });

  function tick() {
    if (document.hidden || window.innerWidth <= 768) {
      timer = setTimeout(tick, 1800);
      return;
    }
    if (isPaused || input.value.trim()) {
      timer = setTimeout(tick, 700);
      return;
    }

    const isEn = typeof currentSiteLang !== 'undefined' && currentSiteLang === 'en';
    const activePhrases = isEn ? phrasesEn : phrasesVi;
    if (phraseIdx >= activePhrases.length) phraseIdx = 0;
    const current = activePhrases[phraseIdx];

    if (isDeleting) {
      charIdx--;
      input.setAttribute('placeholder', current.substring(0, charIdx) || ' ');
      if (charIdx <= 0) {
        isDeleting = false;
        phraseIdx = (phraseIdx + 1) % activePhrases.length;
        timer = setTimeout(tick, 450);
        return;
      }
      timer = setTimeout(tick, 35);
    } else {
      charIdx++;
      input.setAttribute('placeholder', current.substring(0, charIdx));
      if (charIdx >= current.length) {
        isDeleting = true;
        timer = setTimeout(tick, 2000);
        return;
      }
      timer = setTimeout(tick, 65);
    }
  }

  timer = setTimeout(tick, 600);
}

// =====================================================================
// 15. ĐĂNG KÝ BẢN TIN THEO CHỦ ĐỀ (NEWSLETTER)
// =====================================================================
function getSelectedNewsletterTopics() {
  const chips = Array.from(document.querySelectorAll('#newsletterTopicSelector .nl-topic-chip.active'));
  const keys = chips.map(el => el.getAttribute('data-topic')).filter(Boolean);
  return keys.length ? keys : ['preorder'];
}

function syncNewsletterWaveBadge() {
  const waveTextEl = document.getElementById('nlCurrentWaveText');
  if (!waveTextEl) return;
  const pubInfo = storeSettings?.newsletter_public_info;
  const selected = getSelectedNewsletterTopics();
  const primary = selected[0] || 'preorder';
  if (pubInfo && Array.isArray(pubInfo.topics)) {
    const found = pubInfo.topics.find(t => t.key === primary) || pubInfo.topics[0];
    if (found && found.batchName) {
      waveTextEl.textContent = found.batchName;
      return;
    }
  }
  if (pubInfo?.defaultBatchName) {
    waveTextEl.textContent = pubInfo.defaultBatchName;
  }
}

function toggleNewsletterTopic(btn) {
  if (!btn) return;
  const activeChips = document.querySelectorAll('#newsletterTopicSelector .nl-topic-chip.active');
  if (btn.classList.contains('active') && activeChips.length <= 1) {
    showToast('Vui lòng chọn ít nhất 1 chủ đề nhận bản tin!', 'info');
    return;
  }
  btn.classList.toggle('active');
  syncNewsletterWaveBadge();
}
window.toggleNewsletterTopic = toggleNewsletterTopic;

async function handleNewsletterSubmit(e) {
  e.preventDefault();
  const input = document.getElementById('newsletterEmail');
  const btn = document.getElementById('btnNewsletterSubmit');
  const feedbackEl = document.getElementById('newsletterFeedbackMsg');
  if (!input) return;
  const email = input.value.trim();

  if (!email || !email.includes('@')) {
    if (feedbackEl) {
      feedbackEl.textContent = 'Vui lòng nhập địa chỉ email hợp lệ.';
      feedbackEl.className = 'newsletter-feedback-msg is-error';
    }
    showToast('Vui lòng nhập địa chỉ email hợp lệ!', 'error');
    return;
  }

  const topics = getSelectedNewsletterTopics();
  const prevBtnHtml = btn ? btn.innerHTML : '';
  if (btn) {
    btn.disabled = true;
    btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Đang gửi...';
  }

  try {
    const json = await safeFetch('/api/newsletter', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, topics })
    });
    const okMsg = json?.message || 'Đăng ký nhận lịch mở cọc thành công!';
    if (json && json.success === false) {
      if (feedbackEl) {
        feedbackEl.textContent = okMsg;
        feedbackEl.className = 'newsletter-feedback-msg is-error';
      }
      showToast(okMsg, 'error');
    } else {
      const data = json?.data || {};
      const topicStr = Array.isArray(data.topicLabels) && data.topicLabels.length ? data.topicLabels.join(', ') : '';
      const waveStr = data.batchName ? `Đợt: ${data.batchName}` : '';
      if (feedbackEl) {
        feedbackEl.innerHTML = `<div>${escapeHtml(okMsg)}</div>${(waveStr || topicStr) ? `<div style="margin-top:4px; font-size:11.5px; opacity:0.9;">${escapeHtml(waveStr)}${waveStr && topicStr ? ' • ' : ''}${topicStr ? `Chủ đề: ${escapeHtml(topicStr)}` : ''}</div>` : ''}`;
        feedbackEl.className = 'newsletter-feedback-msg is-success';
      }
      showToast(okMsg, 'success');
      if (!currentUser?.email) input.value = '';
    }
  } catch (err) {
    const errMsg = 'Không thể kết nối máy chủ đăng ký, vui lòng thử lại sau ít phút.';
    if (feedbackEl) {
      feedbackEl.textContent = errMsg;
      feedbackEl.className = 'newsletter-feedback-msg is-error';
    }
    showToast(errMsg, 'error');
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.innerHTML = prevBtnHtml;
    }
  }
}

// =====================================================================
// 16. MODAL & NAVIGATION UTILITIES (MOBILE DRAWER, FILTER & SCROLL)
// =====================================================================
function openWarrantyModal() {
  const modal = document.getElementById('warrantyPolicyModal');
  if (modal) modal.classList.add('active');
}
window.openWarrantyModal = openWarrantyModal;

function closeModal(modalId) {
  const modal = document.getElementById(modalId);
  if (modal) modal.classList.remove('active');
  if (modalId === 'quickViewModal') {
    closeStorefrontGalleryLightbox();
    if (typeof resumeHeroSlider === 'function') resumeHeroSlider();
    if (window.location.hash && window.location.hash.startsWith('#product-')) {
      try {
        history.replaceState(null, '', window.location.pathname + window.location.search);
      } catch (_) {}
    }
  }
  if (modalId === 'checkoutModal') {
    document.body.classList.remove('checkout-modal-open');
    if (paymentPollInterval) {
      clearInterval(paymentPollInterval);
      paymentPollInterval = null;
    }
    activeStep4OrderCode = null;
    currentCheckoutStep = 1;
    sessionStorage.removeItem('minigt_checkout_step');
    const p4 = document.getElementById('checkoutStepPane4');
    if (p4) p4.style.display = 'none';
    const p1 = document.getElementById('checkoutStepPane1');
    if (p1) p1.style.display = 'block';
    renderCartDrawer();
    updateCartBadge();
  }
}

function toggleMobileNav() {
  const drawer = document.getElementById('mobileNavDrawer');
  const overlay = document.getElementById('mobileDrawerOverlay');
  if (drawer) {
    const isOpen = drawer.classList.contains('active');
    if (isOpen) {
      closeMobileNav();
    } else {
      drawer.classList.add('active');
      if (overlay) overlay.classList.add('active');
      document.body.classList.add('mobile-drawer-open');
      document.body.style.overflow = 'hidden';
      if (typeof playHoverBeep === 'function') playHoverBeep(600, 0.05);
    }
  }
}

function closeMobileNav() {
  const drawer = document.getElementById('mobileNavDrawer');
  const overlay = document.getElementById('mobileDrawerOverlay');
  if (drawer) drawer.classList.remove('active');
  if (overlay) overlay.classList.remove('active');
  document.body.classList.remove('mobile-drawer-open');
  document.body.style.overflow = '';
}

// Hỗ trợ vuốt trái (Swipe Left) trên Mobile Drawer & phím Escape để đóng menu mượt mà
(function initMobileDrawerGestures() {
  let touchStartX = 0;
  let touchStartY = 0;
  document.addEventListener('touchstart', (e) => {
    const drawer = document.getElementById('mobileNavDrawer');
    if (!drawer || !drawer.classList.contains('active')) return;
    if (e.touches && e.touches.length === 1) {
      touchStartX = e.touches[0].clientX;
      touchStartY = e.touches[0].clientY;
    }
  }, { passive: true });

  document.addEventListener('touchend', (e) => {
    const drawer = document.getElementById('mobileNavDrawer');
    if (!drawer || !drawer.classList.contains('active')) return;
    if (e.changedTouches && e.changedTouches.length === 1) {
      const dx = e.changedTouches[0].clientX - touchStartX;
      const dy = Math.abs(e.changedTouches[0].clientY - touchStartY);
      if (dx < -55 && dy < 45) {
        closeMobileNav();
      }
    }
  }, { passive: true });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      const drawer = document.getElementById('mobileNavDrawer');
      if (drawer && drawer.classList.contains('active')) {
        closeMobileNav();
      }
    }
  });
})();

window.toggleMobileNav = toggleMobileNav;
window.closeMobileNav = closeMobileNav;

function handleMobileSearch(e) {
  if (e && e.preventDefault) e.preventDefault();
  const input = document.getElementById('mobileSearchInput');
  if (!input) return;
  const query = input.value.trim().toLowerCase();
  closeMobileNav();
  if (!query) return;

  const catalog = document.getElementById('catalog');
  if (catalog) catalog.scrollIntoView({ behavior: 'smooth' });

  const container = document.getElementById('mainProductGrid');
  if (!container) return;

  const filtered = allProducts.filter(p => {
    const name = String(p.Name || p.name || '').toLowerCase();
    const sku = String(p.Sku || p.sku || '').toLowerCase();
    const carNum = String(p.CarNumber || p.carNumber || '').toLowerCase();
    const brand = String(p.Brand || p.brand || '').toLowerCase();
    const catName = String(p.CategoryName || p.categoryName || (p.category && p.category.name) || '').toLowerCase();
    const edition = String(p.EditionNote || p.editionNote || '').toLowerCase();
    return name.includes(query) || sku.includes(query) || carNum.includes(query) || brand.includes(query) || catName.includes(query) || edition.includes(query);
  });

  if (filtered.length === 0) {
    container.innerHTML = `
      <div style="grid-column: 1 / -1; text-align: center; padding: 48px 20px; color: #64748b; background: #f8fafc; border-radius: 14px; border: 1px dashed #cbd5e1;">
        <i class="fa-solid fa-car-side" style="font-size: 40px; margin-bottom: 14px; opacity: 0.4;"></i>
        <h4 style="margin: 0 0 8px 0; color: #0f172a; font-weight: 700;">Không tìm thấy mô hình xe phù hợp</h4>
        <p style="margin: 0 0 16px 0;">Từ khóa tra cứu: "<strong>${escapeHtml(query)}</strong>"</p>
        <button class="btn btn-secondary" onclick="filterAndScroll(event, 'all')">Xem tất cả xe</button>
      </div>
    `;
  } else {
    container.innerHTML = filtered.map((p, idx) => createProductCardHTML(p, idx)).join('');
    refreshScrollReveal();
  }
}

function scrollToSection(eventOrId, possibleId) {
  let id = possibleId;
  if (typeof eventOrId === 'string') {
    id = eventOrId;
  } else if (eventOrId && eventOrId.preventDefault) {
    eventOrId.preventDefault();
  }
  if (!id && typeof eventOrId === 'string') id = eventOrId;
  const el = document.getElementById(id);
  if (el) {
    el.scrollIntoView({ behavior: 'smooth' });
  }
}

function filterAndScroll(event, filterKey) {
  if (event && event.preventDefault) event.preventDefault();

  // Reset trang về 1 để tránh lỗi rỗng danh sách khi đang ở trang sau
  catalogCurrentPage = 1;

  // Reset bộ lọc hãng về 'all' và xóa ô tìm kiếm để thấy đầy đủ sản phẩm của mục
  currentBrandFilter = 'all';
  const selB = document.getElementById('catalogBrandFilter');
  if (selB) selB.value = 'all';

  currentSort = 'default';
  const selS = document.getElementById('catalogSortSelect');
  if (selS) selS.value = 'default';

  const searchInput = document.getElementById('catalogSearchInput') || document.getElementById('mainSearchInput');
  if (searchInput) searchInput.value = '';

  currentFilter = filterKey;
  startSiteProgressBar();

  // Active filter pills
  document.querySelectorAll('.filter-pill').forEach(btn => {
    if (btn.getAttribute('data-filter') === filterKey) {
      btn.classList.add('active');
    } else {
      btn.classList.remove('active');
    }
  });

  if (typeof updateFilterCounts === 'function') updateFilterCounts();
  renderProductsGrid();

  const catalog = document.getElementById('catalog');
  if (catalog) {
    catalog.scrollIntoView({ behavior: 'smooth' });
  }

  // Thêm hiệu ứng nhấp nháy highlight nhẹ để khách nhận biết ngay các xe Pre-Order
  if (filterKey === 'pre_order') {
    setTimeout(() => {
      document.querySelectorAll('.product-card').forEach(card => {
        card.classList.add('card-highlight-pulse');
        setTimeout(() => card.classList.remove('card-highlight-pulse'), 1600);
      });
    }, 450);
  }

  if (typeof playHoverBeep === 'function') playHoverBeep(520, 0.04);
  setTimeout(() => finishSiteProgressBar(), 180);
}

function filterGt3Cards(type, btn) {
  document.querySelectorAll('.gt3-tab-btn').forEach(b => b.classList.remove('active'));
  if (btn) btn.classList.add('active');
  const cards = document.querySelectorAll('.gt3-dino-card');
  cards.forEach(card => {
    if (type === 'all' || card.classList.contains(`${type}-theme`)) {
      card.style.display = 'flex';
      card.style.opacity = '1';
    } else {
      card.style.display = 'none';
    }
  });
  if (typeof playHoverBeep === 'function') playHoverBeep(640, 0.04);
}

function scrollToAoCard(cardId) {
  const el = document.getElementById(cardId);
  if (!el) return;
  el.scrollIntoView({ behavior: 'smooth', block: 'center' });
  el.classList.remove('card-highlight-pulse');
  void el.offsetWidth; // Force reflow to re-trigger animation
  el.classList.add('card-highlight-pulse');
  if (typeof playHoverBeep === 'function') playHoverBeep(580, 0.05);
}

// =====================================================================
// 17. HIỆU ỨNG GIAO DIỆN CAO CẤP: MAGNETIC GLIDER, 3D TILT, SOUND FX, COUNTERS
// =====================================================================

// 17.1 Web Audio API Synthesizer (Micro-interactions)
let audioCtx = null;
let soundFxEnabled = false;

function initAudioContext() {
  if (!audioCtx) {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (AudioContextClass) {
      audioCtx = new AudioContextClass();
    }
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume();
  }
}

function toggleAudioFx() {
  initAudioContext();
  soundFxEnabled = !soundFxEnabled;
  const btn = document.getElementById('soundToggleBtn');
  if (btn) {
    if (soundFxEnabled) {
      btn.classList.add('active');
      btn.innerHTML = '<i class="fa-solid fa-volume-high"></i>';
      btn.setAttribute('title', 'Âm thanh tương tác: Bật (Nhấn để tắt)');
      playHoverBeep(660, 0.1);
      showToast('Đã bật âm thanh tương tác Mini GT!', 'info');
    } else {
      btn.classList.remove('active');
      btn.innerHTML = '<i class="fa-solid fa-volume-xmark"></i>';
      btn.setAttribute('title', 'Âm thanh tương tác: Tắt (Nhấn để bật)');
      showToast('Đã tắt âm thanh giao diện!', 'info');
    }
  }
}

function playHoverBeep() {
  // Audio effects disabled per user request
}

// 17.2 Magnetic Menu Glider
function initMagneticNavGlider() {
  const navList = document.getElementById('mainNavList');
  const glider = document.getElementById('navGlider');
  if (!navList || !glider) return;

  const navLinks = navList.querySelectorAll('.nav-item > .nav-link');

  function updateGliderTo(link) {
    if (!link) {
      glider.style.opacity = '0';
      return;
    }
    const item = link.closest('.nav-item');
    if (!item) return;

    const itemRect = item.getBoundingClientRect();
    const listRect = navList.getBoundingClientRect();
    const left = itemRect.left - listRect.left + navList.scrollLeft;
    const width = itemRect.width;

    glider.style.opacity = '1';
    glider.style.transform = `translateX(${left}px)`;
    glider.style.width = `${width}px`;
  }

  // Khởi tạo vị trí ban đầu theo link active
  const activeLink = navList.querySelector('.nav-link.active') || navLinks[0];
  if (activeLink) {
    setTimeout(() => updateGliderTo(activeLink), 150);
  }

  navLinks.forEach(link => {
    link.addEventListener('mouseenter', () => {
      updateGliderTo(link);
      playHoverBeep(520, 0.03);
    });

    link.addEventListener('click', () => {
      navLinks.forEach(l => l.classList.remove('active'));
      link.classList.add('active');
      updateGliderTo(link);
      playHoverBeep(620, 0.05);
    });
  });

  navList.addEventListener('mouseleave', () => {
    const currentActive = navList.querySelector('.nav-link.active');
    if (currentActive) {
      updateGliderTo(currentActive);
    } else {
      glider.style.opacity = '0';
    }
  });

  window.addEventListener('resize', () => {
    const currentActive = navList.querySelector('.nav-link.active');
    if (currentActive) updateGliderTo(currentActive);
  });
}

// 17.3 Scroll Progress Bar (Throttled with requestAnimationFrame for 60fps Mobile Performance)
function initScrollProgressBar() {
  const progressBar = document.getElementById('navScrollProgress');
  if (!progressBar) return;

  let ticking = false;
  window.addEventListener('scroll', () => {
    if (!ticking) {
      window.requestAnimationFrame(() => {
        const scrollTop = window.scrollY || document.documentElement.scrollTop;
        const docHeight = document.documentElement.scrollHeight - window.innerHeight;
        const scrollPercent = docHeight > 0 ? (scrollTop / docHeight) * 100 : 0;
        progressBar.style.width = `${Math.min(100, Math.max(0, scrollPercent))}%`;
        ticking = false;
      });
      ticking = true;
    }
  }, { passive: true });
}

// 17.4 Animated Live Storefront Counters
function initInteractiveCounters() {
  const counters = document.querySelectorAll('.metric-counter');
  if (!counters.length) return;

  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    counters.forEach(el => {
      const target = parseFloat(el.getAttribute('data-target')) || 0;
      const isDecimal = String(el.getAttribute('data-target')).includes('.');
      el.textContent = isDecimal ? target.toFixed(1) : target.toLocaleString('vi-VN');
    });
    return;
  }

  const observer = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        const el = entry.target;
        observer.unobserve(el);

        const target = parseFloat(el.getAttribute('data-target')) || 0;
        const isDecimal = String(el.getAttribute('data-target')).includes('.');
        const duration = 1600;
        const startTime = performance.now();

        function updateCount(currentTime) {
          const elapsed = currentTime - startTime;
          const progress = Math.min(elapsed / duration, 1);
          // Ease out cubic
          const ease = 1 - Math.pow(1 - progress, 3);
          const currentVal = target * ease;

          if (isDecimal) {
            el.textContent = currentVal.toFixed(1);
          } else {
            el.textContent = Math.round(currentVal).toLocaleString('vi-VN');
          }

          if (progress < 1) {
            requestAnimationFrame(updateCount);
          } else {
            if (isDecimal) el.textContent = target.toFixed(1);
            else el.textContent = target.toLocaleString('vi-VN');
          }
        }

        requestAnimationFrame(updateCount);
      }
    });
  }, { threshold: 0.2 });

  counters.forEach(c => observer.observe(c));
}

// 17.5 3D Parallax Tilt Effects on Cards & Hero Banner
function init3DParallaxTilt() {
  // Disabled as per user request to prevent 3D tilting on mouse movement/click
}

// 17.6 Hiệu ứng bắn pháo giấy chúc mừng khi đặt đơn hoặc xác nhận nhận hàng
function launchCollectorConfetti() {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const colors = ['#e11d48', '#f59e0b', '#10b981', '#3b82f6', '#8b5cf6', '#fb923c'];
  const container = document.createElement('div');
  container.style.cssText = 'position:fixed; inset:0; pointer-events:none; z-index:99998; overflow:hidden;';
  document.body.appendChild(container);

  for (let i = 0; i < 42; i++) {
    const piece = document.createElement('div');
    const size = 6 + Math.random() * 7;
    const left = 15 + Math.random() * 70;
    const color = colors[i % colors.length];
    const duration = 1200 + Math.random() * 1100;
    const delay = Math.random() * 220;

    piece.style.cssText = `
      position:absolute;
      top:-20px;
      left:${left}%;
      width:${size}px;
      height:${size * 1.4}px;
      background:${color};
      border-radius:2px;
      opacity:0.95;
      transform:rotate(${Math.random() * 360}deg);
      transition:transform ${duration}ms cubic-bezier(0.2, 0.8, 0.3, 1), top ${duration}ms cubic-bezier(0.2, 0.8, 0.3, 1), opacity ${duration}ms ease;
    `;
    container.appendChild(piece);

    setTimeout(() => {
      piece.style.top = `${70 + Math.random() * 30}%`;
      piece.style.transform = `translateX(${(Math.random() - 0.5) * 240}px) rotate(${360 + Math.random() * 720}deg)`;
      piece.style.opacity = '0';
    }, 20 + delay);
  }

  setTimeout(() => {
    if (container.parentNode) container.remove();
  }, 2600);
}

// 17.7 Bộ đếm số liệu Showroom (Showroom Stats Strip)
function initShowroomCounters() {
  const counters = document.querySelectorAll('#showroomStatsGrid .counter-value');
  if (!counters.length) return;

  const observer = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (!entry.isIntersecting) return;
      const el = entry.target;
      observer.unobserve(el);

      const target = parseFloat(el.getAttribute('data-count')) || 0;
      const suffix = el.getAttribute('data-suffix') || '';
      const duration = 1500;
      const start = performance.now();

      function step(now) {
        const p = Math.min((now - start) / duration, 1);
        const ease = 1 - Math.pow(1 - p, 3);
        const val = Math.round(target * ease);
        el.textContent = val.toLocaleString('vi-VN') + suffix;
        if (p < 1) requestAnimationFrame(step);
      }
      requestAnimationFrame(step);
    });
  }, { threshold: 0.25 });

  counters.forEach(c => observer.observe(c));
}

// 17.8 So sánh thông số mô hình 1:64 (Tối đa 3 xe)
function toggleCompareModel(productId, event) {
  if (event && event.stopPropagation) event.stopPropagation();
  const id = Number(productId);
  const idx = compareList.indexOf(id);

  if (idx >= 0) {
    compareList.splice(idx, 1);
    showToast('Đã bỏ mẫu xe khỏi danh sách so sánh.', 'info');
  } else {
    if (compareList.length >= 3) {
      showToast('Chỉ có thể so sánh tối đa 3 mẫu mô hình cùng lúc!', 'error');
      return;
    }
    compareList.push(id);
    showToast(`Đã thêm vào khay so sánh (${compareList.length}/3 mẫu xe)!`, 'success');
  }

  localStorage.setItem('minigt_compare_ids', JSON.stringify(compareList));
  renderProductsGrid();
  renderPreOrderQuickRow();
  renderCompareFloatingBar();
}

function renderCompareFloatingBar() {
  const bar = document.getElementById('compareFloatingBar');
  const slotsEl = document.getElementById('compareBarSlots');
  const countEl = document.getElementById('compareCountBadge');
  if (!bar || !slotsEl) return;

  const validProducts = compareList
    .map(id => allProducts.find(p => Number(p.Id || p.ProductId) === Number(id)))
    .filter(Boolean);

  if (countEl) countEl.textContent = `${validProducts.length}/3`;

  if (validProducts.length === 0) {
    bar.classList.remove('active');
    return;
  }

  bar.classList.add('active');
  slotsEl.innerHTML = validProducts.map(p => {
    const pid = p.Id || p.ProductId;
    return `
      <div class="compare-slot-chip">
        <img src="${escapeHtml(resolveStorefrontImageUrl(p.ImageUrl || 'image/hero-banner.jpg'))}" onerror="this.onerror=null; this.src='image/hero-banner.jpg';" alt="${escapeHtml(p.Name)}">
        <span>${escapeHtml(p.Name)}</span>
        <button type="button" onclick="toggleCompareModel(${pid}, event)" title="Xóa khỏi so sánh">&times;</button>
      </div>
    `;
  }).join('');
}

function clearCompareList() {
  compareList = [];
  localStorage.removeItem('minigt_compare_ids');
  renderCompareFloatingBar();
  renderProductsGrid();
  renderPreOrderQuickRow();
}

function openCompareModal() {
  const modal = document.getElementById('compareModal');
  const body = document.getElementById('compareModalContent') || document.getElementById('compareModalBody');
  if (!modal || !body) return;

  const prods = (allProducts && allProducts.length ? allProducts : FALLBACK_PRODUCTS);
  const items = compareList
    .map(id => prods.find(p => Number(p.Id || p.ProductId || p.id) === Number(id)))
    .filter(Boolean);

  if (items.length === 0) {
    showToast('Vui lòng chọn ít nhất 1 mẫu mô hình để so sánh!', 'error');
    return;
  }

  body.innerHTML = `
    <div style="overflow-x:auto;">
      <table style="width:100%; border-collapse:collapse; font-size:13px;">
        <thead>
          <tr>
            <th style="padding:12px; border:1px solid #e2e8f0; background:#f8fafc; text-align:left; width:170px;">Tiêu chí so sánh</th>
            ${items.map(p => {
              const pImg = getProductGalleryImages(p)[0];
              const pName = p.Name || p.name;
              const pSku = p.Sku || p.sku;
              return `
              <th style="padding:12px; border:1px solid #e2e8f0; text-align:center; min-width:210px;">
                <img src="${escapeHtml(resolveStorefrontImageUrl(pImg))}" onerror="this.onerror=null; this.src='image/hero-banner.jpg';" style="width:110px; height:80px; object-fit:contain; margin:0 auto 8px; cursor:pointer;" onclick="closeModal('compareModal'); openQuickView(${p.Id || p.ProductId || p.id});">
                <div style="font-size:13.5px; color:var(--color-navy); font-weight:800; cursor:pointer;" onclick="closeModal('compareModal'); openQuickView(${p.Id || p.ProductId || p.id});">${escapeHtml(pName)}</div>
                <div style="font-size:11px; color:#64748b; font-family:monospace; margin-top:2px;">SKU: #${escapeHtml(pSku)}</div>
              </th>
            `;}).join('')}
          </tr>
        </thead>
        <tbody>
          <tr>
            <td style="padding:10px 12px; border:1px solid #e2e8f0; font-weight:700; background:#f8fafc;">Số lượng đã bán thực tế</td>
            ${items.map(p => {
              const sold = getProductRealSoldCount(p);
              return `<td style="padding:10px 12px; border:1px solid #e2e8f0; text-align:center;"><span class="card-sold-badge ${sold > 0 ? 'has-sales' : 'zero-sales'}"><i class="fa-solid ${sold > 0 ? 'fa-fire-flame-curved' : 'fa-bag-shopping'}"></i> Đã bán ${sold} chiếc</span></td>`;
            }).join('')}
          </tr>
          <tr>
            <td style="padding:10px 12px; border:1px solid #e2e8f0; font-weight:700; background:#f8fafc;">Giá Box / Card</td>
            ${items.map(p => {
              const pricing = getProductBoxCardPricing(p);
              return `
              <td style="padding:10px 12px; border:1px solid #e2e8f0; text-align:center;">
                <div style="font-weight:800; color:var(--color-primary); font-size:15px;">Box: ${formatVND(pricing.finalPriceBox)}</div>
                <div style="font-size:12px; color:#64748b;">Card: ${formatVND(pricing.finalPriceCard)}</div>
                ${pricing.hasDiscount ? `<span style="font-size:10.5px; color:#dc2626; font-weight:700;">(-${pricing.discountPercent}%)</span>` : ''}
              </td>`;
            }).join('')}
          </tr>
          <tr>
            <td style="padding:10px 12px; border:1px solid #e2e8f0; font-weight:700; background:#f8fafc;">Mức cọc giữ xe (30%)</td>
            ${items.map(p => {
              const pricing = getProductBoxCardPricing(p);
              const isPreOrder = String(p.Status || p.status || '').toLowerCase() === 'pre_order';
              const dep = p.DepositAmount || Math.round(pricing.finalPriceBox * 0.3);
              return `<td style="padding:10px 12px; border:1px solid #e2e8f0; text-align:center; font-weight:700; color:#2563eb;">${isPreOrder ? formatVND(dep) : 'Sẵn hàng (Không cần cọc)'}</td>`;
            }).join('')}
          </tr>
          <tr>
            <td style="padding:10px 12px; border:1px solid #e2e8f0; font-weight:700; background:#f8fafc;">Trạng thái kho</td>
            ${items.map(p => {
              const st = String(p.Status || p.status || '').toLowerCase();
              return `<td style="padding:10px 12px; border:1px solid #e2e8f0; text-align:center;">${st === 'in_stock' ? '<span style="color:#16a34a; font-weight:800;">✅ Sẵn hàng giao ngay</span>' : (st === 'pre_order' ? '<span style="color:#d97706; font-weight:800;">⏳ Nhận cọc Pre-Order</span>' : '<span style="color:#dc2626; font-weight:800;">Hết hàng</span>')}</td>`;
            }).join('')}
          </tr>
          <tr>
            <td style="padding:10px 12px; border:1px solid #e2e8f0; font-weight:700; background:#f8fafc;">Phiên bản / Ghi chú</td>
            ${items.map(p => `<td style="padding:10px 12px; border:1px solid #e2e8f0; text-align:center;">${escapeHtml(p.EditionNote || p.editionNote || p.CategoryName || 'Standard Blister / Box 1:64')}</td>`).join('')}
          </tr>
          <tr>
            <td style="padding:10px 12px; border:1px solid #e2e8f0; font-weight:700; background:#f8fafc;">Chất liệu & Tỷ lệ</td>
            ${items.map(() => `<td style="padding:10px 12px; border:1px solid #e2e8f0; text-align:center;">Diecast Kim Loại • Lốp Cao Su • Tỷ lệ 1:64</td>`).join('')}
          </tr>
          <tr>
            <td style="padding:10px 12px; border:1px solid #e2e8f0; font-weight:700; background:#f8fafc;">Thao tác nhanh</td>
            ${items.map(p => {
              const pid = p.Id || p.ProductId || p.id;
              const isPreOrder = String(p.Status || p.status || '').toLowerCase() === 'pre_order';
              return `
                <td style="padding:10px 12px; border:1px solid #e2e8f0; text-align:center;">
                  <button type="button" class="btn btn-primary btn-sm" onclick="closeModal('compareModal'); handleCardAction(${pid}, event);">
                    <i class="fa-solid fa-cart-plus"></i> ${isPreOrder ? 'Đặt cọc mẫu này' : 'Mua mẫu này'}
                  </button>
                </td>
              `;
            }).join('')}
          </tr>
        </tbody>
      </table>
    </div>
  `;
  modal.classList.add('active');
}

// 17.9 Đã tắt thông báo mẫu ảo để đảm bảo 100% dữ liệu hiển thị trên website là dữ liệu thật
function initLiveCollectorActivityPopup() {
  const popup = document.getElementById('liveCollectorPopup');
  if (popup) {
    popup.classList.remove('active');
    popup.style.display = 'none';
  }
}

function scrollToTop() {
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function setupScrollEffects() {
  const header = document.querySelector('.main-header');
  const bttBtn = document.getElementById('backToTopBtn');
  const progressFill = document.getElementById('scrollProgressFill');
  const circumference = 2 * Math.PI * 20;

  let ticking = false;

  window.addEventListener('scroll', () => {
    if (!ticking) {
      window.requestAnimationFrame(() => {
        const scrollTop = window.scrollY || document.documentElement.scrollTop;
        const docHeight = document.documentElement.scrollHeight - document.documentElement.clientHeight;
        const scrollPercent = docHeight > 0 ? (scrollTop / docHeight) : 0;

        // Sticky Frosted Header
        if (header) {
          if (scrollTop > 40) {
            header.classList.add('scrolled');
          } else {
            header.classList.remove('scrolled');
          }
        }

        // Back to Top Progress & Visibility
        if (bttBtn) {
          if (scrollTop > 220) {
            bttBtn.classList.add('visible');
          } else {
            bttBtn.classList.remove('visible');
          }

          if (progressFill) {
            const offset = circumference - (scrollPercent * circumference);
            progressFill.style.strokeDashoffset = Math.max(0, offset);
          }
        }

        ticking = false;
      });
      ticking = true;
    }
  }, { passive: true });
}

let scrollObserver = null;
function setupScrollReveal() {
  if (!('IntersectionObserver' in window)) return;

  scrollObserver = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('revealed');
        scrollObserver.unobserve(entry.target);
      }
    });
  }, {
    root: null,
    rootMargin: '0px 0px -40px 0px',
    threshold: 0.08
  });

  document.querySelectorAll('.section-header, .benefit-card, .combo-card, .flow-step, .metric-card, .scale-visual-ruler, .warranty-highlight-strip').forEach(el => {
    el.classList.add('reveal-on-scroll');
    scrollObserver.observe(el);
  });
}

function refreshScrollReveal() {
  if (!scrollObserver) return;
  const cards = document.querySelectorAll('.product-card.reveal-on-scroll:not(.revealed)');
  cards.forEach((card, idx) => {
    card.style.transitionDelay = `${(idx % 6) * 0.045}s`;
    scrollObserver.observe(card);
  });
}

function setupShortcuts() {
  const searchInput = document.getElementById('headerSearchInput');
  if (!searchInput) return;

  document.addEventListener('keydown', (e) => {
    const activeTag = document.activeElement ? document.activeElement.tagName.toLowerCase() : '';
    if (activeTag === 'input' || activeTag === 'textarea') return;

    if (e.key === '/' || (e.ctrlKey && e.key.toLowerCase() === 'k')) {
      e.preventDefault();
      searchInput.focus();
      searchInput.select();
    }
  });
}

// =====================================================================
// 17.10 CÀI ĐẶT GIAO DIỆN SÁNG/TỐI (THEME MODE) & ĐA NGÔN NGỮ (VN / EN)
// =====================================================================
let currentThemeMode = localStorage.getItem('minigt_theme') || 'light';
let currentSiteLang = localStorage.getItem('minigt_lang') || 'vi';

function applyThemeMode(theme, showFeedback = false) {
  currentThemeMode = theme === 'dark' ? 'dark' : 'light';
  try { localStorage.setItem('minigt_theme', currentThemeMode); } catch (_) {}

  document.documentElement.setAttribute('data-theme', currentThemeMode);
  document.documentElement.classList.toggle('dark-mode', currentThemeMode === 'dark');
  document.body.classList.toggle('dark-mode', currentThemeMode === 'dark');

  const isDark = currentThemeMode === 'dark';
  const isEn = typeof currentSiteLang !== 'undefined' && currentSiteLang === 'en';

  // 1. Segmented control inside Header Settings Menu
  const segLight = document.getElementById('segThemeLight');
  const segDark = document.getElementById('segThemeDark');
  if (segLight && segDark) {
    segLight.classList.toggle('active', !isDark);
    segDark.classList.toggle('active', isDark);
    segLight.setAttribute('aria-pressed', (!isDark).toString());
    segDark.setAttribute('aria-pressed', isDark.toString());
  }

  // 2. Segmented control inside Mobile Drawer
  const drawerSegLight = document.getElementById('drawerSegLight');
  const drawerSegDark = document.getElementById('drawerSegDark');
  if (drawerSegLight && drawerSegDark) {
    drawerSegLight.classList.toggle('active', !isDark);
    drawerSegDark.classList.toggle('active', isDark);
    drawerSegLight.setAttribute('aria-pressed', (!isDark).toString());
    drawerSegDark.setAttribute('aria-pressed', isDark.toString());
  }

  // 3. Optional quick indicators if present
  const topIcon = document.getElementById('topThemeIcon');
  const topText = document.getElementById('topThemeText');
  if (topIcon) topIcon.className = isDark ? 'fa-solid fa-sun' : 'fa-solid fa-moon';
  if (topText) topText.textContent = isDark ? (isEn ? 'Light' : 'Sáng') : (isEn ? 'Dark' : 'Tối');

  if (showFeedback && typeof showToast === 'function') {
    showToast(
      isDark
        ? (isEn ? 'Switched to Collector Dark Mode 🌙' : 'Đã bật Giao diện Tối (Dark Mode Collector) 🌙')
        : (isEn ? 'Switched to Showroom Light Mode ☀️' : 'Đã chuyển sang Giao diện Sáng (Showroom Light) ☀️'),
      'info'
    );
  }
}

function setThemeMode(theme, showFeedback = true) {
  applyThemeMode(theme, showFeedback);
}
window.setThemeMode = setThemeMode;

function toggleThemeMode() {
  applyThemeMode(currentThemeMode === 'dark' ? 'light' : 'dark', true);
}
window.toggleThemeMode = toggleThemeMode;

function toggleHeaderSettingsMenu(event) {
  if (event && event.stopPropagation) {
    event.stopPropagation();
  }
  const menu = document.getElementById('headerSettingsMenu');
  if (menu) menu.classList.toggle('active');
}
window.toggleHeaderSettingsMenu = toggleHeaderSettingsMenu;

document.addEventListener('click', (e) => {
  const wrap = document.getElementById('headerSettingsWrap');
  const menu = document.getElementById('headerSettingsMenu');
  if (menu && menu.classList.contains('active') && wrap && !wrap.contains(e.target)) {
    menu.classList.remove('active');
  }
});

const I18N_TRANSLATIONS = {
  en: {
    // Topbar & Navigation
    topbar_ticker: 'Global Pre-Order: <strong>Liberty Walk LBWK, GT3 IMSA, F1 Las Vegas &amp; Secret Chase</strong> | <i class="fa-regular fa-clock" style="font-size:11px; margin-left:4px;"></i> Deadline: <strong>Nov 2026</strong>',
    topbarLeft: '<i class="fa-solid fa-shield-halved" style="color:#e11d48; margin-right:4px;"></i> Official <strong>TSM-Model (MINI GT) 1:64</strong> Distributor in Bien Hoa • Sealed Box &amp; Blister Card',
    topbarTrackBtn: '<i class="fa-solid fa-magnifying-glass-location"></i> Track Order',
    topbarOrdersBtn: '<i class="fa-solid fa-box-archive"></i> My Orders (SPX)',
    topbarThemeLabel: '<i class="fa-solid fa-circle-half-stroke"></i> Theme Mode',
    topbarLangLabel: '<i class="fa-solid fa-language"></i> Language (VN / EN)',
    nav_admin: 'Store Admin',
    nav_track: 'Track Order',
    nav_guide: '1:64 Handbook',
    nav_home: 'Home',
    nav_preorder: 'Pre-Order 2026',
    nav_lbwk: 'Liberty Walk LBWK',
    nav_gt3: 'IMSA GT3 &amp; F1',
    nav_chase: 'Secret Chase',
    nav_hub: '1:64 Collector Hub',
    btnSignIn: 'Sign In',
    btn_signin: 'Sign In',
    search_placeholder: 'Search SKU, model...',
    searchPlaceholder: 'Search SKU, model...',
    settings_title: '<i class="fa-solid fa-sliders"></i> Display Settings',
    settings_theme: 'Theme',
    settings_lang: 'Language',
    theme_light_short: 'Light',
    theme_dark_short: 'Dark',
    navAll: 'All Models',
    navPreOrder: 'Pre-Order 2026',
    navLbwk: 'Liberty Walk',
    navGt3: 'GT3 & F1 Paddock',
    navBoxSets: 'Box Sets',
    navGuide: '1:64 Collector Hub',
    navShowroom: 'Showroom',
    btnMyOrders: 'My Orders',
    btnCart: 'Cart',
    mob_home: 'Home',
    mob_catalog: 'Models',
    mob_orders: 'SPX Orders',
    mob_cart: 'Cart',
    mobHome: 'Home',
    mobCatalog: '1:64 Models',
    mobLbwk: 'LBWK & GT3',
    mobOrders: 'Orders',
    mobCart: 'Cart',
    drawer_sec_explore: 'EXPLORE COLLECTION',
    drawer_sec_tools: 'COLLECTOR TOOLS & ORDERS',
    drawer_wishlist: 'My Wishlist',
    drawer_sec_support: 'DIRECT SUPPORT',
    // Hero Hotspots & Slides
    hs_view_now: 'View now ➔',
    hs_in_stock: 'In Stock ➔',
    s1Tag: '<span class="pulse-dot"></span> MINI GT 2026 COLLECTION • SEALED BOX & BLISTER CARD',
    s1Title: 'OFFICIAL 1:64 DIECAST<br>MINI GT BIEN HOA',
    s1Desc: 'Choose between <strong>Paper Box</strong> or <strong>Blister Card</strong> packaging, with direct percentage discounts and nationwide SPX Express delivery.',
    s1BtnBuy: 'Explore 1:64 Models &rarr;',
    s1BtnTrack: '<i class="fa-solid fa-magnifying-glass"></i> Track Pre-Order',
    s1PanelBadge: '🔥 HOT PRE-ORDER • BOX & CARD',
    s1PanelTitle: 'SECURE YOUR SLOT',
    s1CountdownLabel: '⏰ Pre-Order Batch Closes In:',
    // Hero Slide 2
    s2_badge: '<i class="fa-solid fa-shield-halved"></i> LIBERTY WALK OFFICIAL LICENSED',
    s2_title: 'NISSAN SILVIA S15 LB-SUPER SILHOUETTE',
    s2_desc: 'Official Widebody edition from <strong>LB★WORKS Japan</strong>. Iconic Group 5 aerodynamic silhouette with riveted overfenders, massive GT wing and your choice of <strong>Paper Box</strong> or <strong>Blister Card</strong>.',
    s2_pack_box: '<i class="fa-solid fa-box"></i> Paper Box: <strong>320.000đ</strong>',
    s2_pack_card: '<i class="fa-solid fa-shield-halved"></i> Blister Card: <strong>370.000đ</strong>',
    s2_btn1: 'Explore LB★WORKS ➔',
    s2_btn2: 'View S15 #465 Details',
    s2Tag: '<i class="fa-solid fa-star"></i> WATARU KATO • NAGOYA WIDEBODY 1:64',
    s2Title: 'LIBERTY WALK<br>LB★WORKS EDITION',
    s2Desc: 'Featuring Nissan S15 Super Silhouette, GT-R R35 Type 2, Lamborghini Countach & Ferrari F40 LBWK in both Sealed Box and Blister Card.',
    s2BtnExplore: '<i class="fa-solid fa-bolt"></i> View LBWK Collection &rarr;',
    s2BtnAll: 'Filter LBWK Models',
    // Hero Slide 3
    s3_badge: '<i class="fa-solid fa-flag-checkered"></i> OFFICIAL FORMULA 1 COLLECTION',
    s3_title: 'ORACLE RED BULL RACING F1 — MAX VERSTAPPEN #1',
    s3_desc: 'Precision 1:64 scale World Champion Oracle Red Bull Racing RB18 / RB19: Multi-element front & rear wings, Pirelli P-Zero rubber tires and official MINI GT racing livery.',
    s3_pack_box: '<i class="fa-solid fa-box"></i> Paper Box: <strong>738.000đ</strong> (-10%)',
    s3_pack_card: '<i class="fa-solid fa-shield-halved"></i> Blister Card: <strong>972.000đ</strong> (-10%)',
    s3_btn1: 'View Red Bull RB18 #1 ➔',
    s3_btn2: 'F1 Series Collection',
    s3Tag: '🏆 FORMULA 1 ORACLE RED BULL RACING 1:64',
    s3Title: 'ORACLE RED BULL<br>F1 RB18 & RB19 MAX #1',
    s3Desc: 'Authentic 1:64 F1 championship cars of Max Verstappen #1 & Sergio Perez #11 with pit-crew figures and collector box sets.',
    s3BtnF1: '<i class="fa-solid fa-flag-checkered"></i> Shop F1 Red Bull &rarr;',
    s3BtnBox: 'View Collector Box Sets',
    // Hero Slide 4
    s4_badge: '<i class="fa-solid fa-trophy"></i> IMSA WEATHERTECH GTD PRO • AO RACING',
    s4_title: 'PORSCHE 911 GT3 R: REXY • ROXY • SKELETON',
    s4_desc: 'Complete the iconic AO Racing Porsche 911 GT3 R trio: Green dinosaur <strong>Rexy #80</strong>, Pink dinosaur <strong>Roxy #77</strong> and limited edition <strong>Skeleton #77</strong> Petit Le Mans. Available in both <strong>Box</strong> and <strong>Blister Card</strong>.',
    s4_btn1: 'View AO Racing Trio ➔',
    s4_btn2: 'Filter AO Racing Cars',
    s4Tag: '🦖 AO RACING IMSA GTD PRO • 911 GT3 R (992)',
    s4Title: 'REXY • ROXY<br>& SKELETON TRIO',
    s4Desc: 'Complete the iconic AO Racing Porsche 911 GT3 R trio: #80 Rexy (Green), #77 Roxy (Pink) & #77 Skeleton Halloween Livery.',
    s4BtnRexy: '<i class="fa-solid fa-dragon"></i> Collect Rexy • Roxy • Skeleton &rarr;',
    s4BtnGt3: 'Explore GT3 Paddock',
    // Countdown Box
    countdown_title: 'TSM-MODEL & POP RACE GLOBAL PRE-ORDER SYSTEM',
    countdown_sub_prefix: 'Limited diecast pre-order wave open now:',
    countdown_sub: 'Limited diecast pre-order wave open now: <strong>Estimated Delivery Dec 2026</strong>',
    cd_days: 'DAYS',
    cd_hours: 'HOURS',
    cd_mins: 'MINS',
    cd_secs: 'SECS',
    countdown_btn: 'Pre-Order Slot Now',
    marquee_spx: '<i class="fa-solid fa-truck-fast"></i> SPX EXPRESS 4-LAYER SHOCKPROOF PACKAGING',
    // Catalogue & Filter Pills
    catalog_eyebrow: 'OFFICIAL 1:64 DIE-CAST CATALOGUE (BOX & BLISTER CARD)',
    catalog_title: 'OFFICIAL 2026 1:64 DIECAST COLLECTION',
    catalog_desc: 'Flexible choice between <strong>Paper Box (Save 40k–100k)</strong> and <strong>Blister Card (Collector Pack)</strong>. Direct percentage discounts applied automatically.',
    catalogTitle: 'OFFICIAL 1:64 DIECAST CATALOGUE',
    catalogSub: 'Select Box (Paper Box) or Card (Blister Pack) right on each model — Direct % discount deducted automatically',
    filter_all: 'All Models',
    filter_bestseller: 'Best Sellers',
    filter_instock: 'In Stock',
    filter_preorder: 'Pre-Order 2026',
    filter_lbwk: 'Liberty Walk LBWK',
    filter_chase: 'Secret Chase Car',
    filter_f1: 'Formula 1 Series',
    filter_boxsets: 'Box Sets & Combo',
    filter_aoracing: 'AO Racing GT3',
    pillAll: 'All Models',
    pillBestSeller: 'Best Sellers',
    pillInStock: 'In Stock',
    pillPreOrder: 'Pre-Order 2026',
    pillLbwk: 'Liberty Walk LBWK',
    pillChase: 'Secret Chase Car',
    pillF1: 'Formula 1 Series',
    pillBoxSets: 'Box Sets & Combo',
    pillAoRacing: 'AO Racing GT3',
    // Toolbar & Sort
    toolbar_filtering: 'Filtering:',
    toolbar_brand: 'Brand:',
    brand_all: 'All Brands',
    toolbar_sort: 'Sort by:',
    sort_default: 'Default (Featured)',
    sort_price_asc: 'Price: Low to High ↗',
    sort_price_desc: 'Price: High to Low ↘',
    sort_name_asc: 'Name: A ➔ Z',
    sort_name_desc: 'Name: Z ➔ A',
    sort_newest: 'Newest 2026',
    sort_bestselling: 'Best Sellers',
    // Common Action Buttons
    btn_details: 'Details',
    btn_buy_now: 'Buy Now',
    btn_view_car: 'View Car',
    btn_preorder_deposit: 'Pre-Order',
    // LBWK Section
    lbwk_title: '<span>LIBERTY WALK (LB★WORKS)</span> 1:64 WIDEBODY COLLECTION',
    lbwk_desc: 'Explore Wataru Kato’s widebody heritage: Muscular riveted overfenders, slammed stance, and aerodynamic GT wings crafted in 1:64 diecast metal.',
    lbwk_s15_desc: 'Inspired by 1980s Group 5 racing legends combined with MINI GT diecast engineering: Vented hood, riveted widebody fenders and 5-spoke racing wheels.',
    lbwk_chip_scale: '<i class="fa-solid fa-car-side"></i> Scale 1:64 (~7.3 cm)',
    lbwk_price_from: 'From (Paper Box):',
    lbwk_mini1_sub: 'Riveted widebody kit + Swan-Neck GT Wing',
    lbwk_mini2_sku: '#MGT01055-LW • BLISTER CARD EDITION',
    lbwk_mini2_title: 'LB★WORKS Huracán GT (Wall Display Blister)',
    lbwk_mini2_sub: 'Factory sealed hard blister pack with collector Card Art',
    lbwk_mini3_sub: 'Commemorating the iconic drift run at Goodwood Festival of Speed UK',
    lbwk_btn_all: 'View All LB★WORKS Models',
    // GT3 Paddock & 3 Dino Cards
    ao_banner_title: 'IMSA GTD PRO Dinosaur Racing Collection',
    ao_banner_desc: 'Authentic Porsche 911 GT3 R duo <strong>Rexy #80</strong> &amp; <strong>Roxy #77</strong> alongside the limited <strong>Skeleton #77</strong> Petit Le Mans edition.',
    ao_banner_btn: 'Filter All AO Racing Models',
    rexy_status: 'In Stock Bien Hoa',
    rexy_desc: 'Green T-Rex livery from Sebring &amp; Daytona endurance races. Diecast alloy body, rubber tires, soft flexible mirrors. Paper Box or Blister Card.',
    pack_box_save_label: 'Paper Box Edition (Value Saver)',
    roxy_status: 'On Sale -5%',
    roxy_desc: 'Pink dinosaur Roxy livery at VIR &amp; Road America. Accurate Magenta finish with green dorsal spikes and racing wheels.',
    roxy_pack_label: 'Paper Box Edition (-5% Off)',
    ske_status: 'Pre-Order (Cọc 117.000đ)',
    ske_desc: 'Petit Le Mans Halloween limited edition with sharp skeleton livery on matte black body. 30% deposit keeps original price.',
    // Secret Chase Section
    chase_badge: '<i class="fa-solid fa-crown"></i> PRO COLLECTOR PRIVILEGE',
    chase_title: 'WHAT IS A &ldquo;SECRET CHASE&rdquo; 1/24 DIECAST?',
    chase_desc: 'Inside every factory-sealed master carton of 24 cars from <strong>Pop Race</strong> or <strong>MINI GT</strong>, the manufacturer randomly inserts just <strong>01 special Chase Car</strong> (Mirror Chrome, Unpainted Raw Metal or exclusive livery).',
    chase_b1_title: '2x to 5x Higher Collector Value',
    chase_b1_desc: 'Highly sought after by international collectors due to strict 1/24 production ratios.',
    chase_b2_title: '100% Factory Sealed Box &amp; Blister',
    chase_b2_desc: 'Complete with official TSM-Model / Pop Race hologram seals and protective cases.',
    chase_btn: 'View Secret Chase Models in This Batch',
    // Collector Hub Section
    hub_eyebrow: 'BUILT EXCLUSIVELY FOR 1:64 DIECAST COLLECTORS',
    hub_title: 'EXCLUSIVE 1:64 COLLECTOR TOOLS &amp; GUIDES',
    hub_desc: 'Integrated pro tools found on leading international MINI GT &amp; Pop Race distributors: 1:64 Scale Guide, Showroom Biên Hòa Pickup (0đ, 7-day hold), PayOS VietQR 24/7, and Live Container Wave Tracker.',
    hub_u1_tag: 'SIZE &amp; PACKAGING STANDARD',
    hub_u1_title: 'Official 1:64 Scale Handbook',
    hub_u1_ruler_sub: 'Actual 1:64 model length (Fits in the palm of your hand)',
    hub_u1_ruler_val: 'Length: 7.0 cm – 7.8 cm',
    hub_u1_b1: '<strong><i class="fa-solid fa-box" style="margin-right:4px; color:#3b82f6;"></i> Paper Box:</strong> Compact with inner plastic tray, easy to unbox for diorama display.',
    hub_u1_b2: '<strong><i class="fa-solid fa-shield-halved" style="margin-right:4px; color:#ec4899;"></i> Blister Pack:</strong> Factory sealed rigid clamshell + full Card Art, 100% corner protection.',
    hub_u1_b3: '<strong><i class="fa-solid fa-gem" style="margin-right:4px; color:#06b6d4;"></i> Acrylic Case:</strong> Includes display base + dust-proof acrylic cover (Pop Race / Trends Hobby).',
    hub_u2_tag: 'FAST PICKUP &amp; SAFE PACKING',
    hub_u2_title: 'Showroom Hold &amp; PayOS VietQR 24/7',
    hub_u2_desc: 'Choose <strong>Direct Pickup at Showroom Biên Hòa (0đ shipping)</strong> at checkout with a <strong>7-day hold</strong>, or nationwide <strong>SPX Express</strong> delivery with automated 24/7 PayOS VietQR confirmation.',
    hub_u2_box_title: '<i class="fa-solid fa-shield-cat" style="color:#e10600;"></i> Standard 3-Layer Shockproof Packing:',
    hub_u2_box_desc: 'Bubble wrap + rigid carton reinforcement protects paper boxes and blister cards during nationwide SPX Express shipping.',
    hub_u2_btn: 'Open Cart &amp; Checkout Now',
    hub_u3_tag: 'BIEN HOA WAREHOUSE ARRIVALS',
    hub_u3_title: 'Pre-Order Container Wave Tracker',
    hub_w1_sub: 'Hong Kong Port ➔ Bien Hoa Warehouse',
    hub_w1_badge: 'Arrived',
    hub_w2_sub: 'Estimated release: Nov 20, 2026',
    hub_w2_badge: 'Open for Pre-Order',
    hub_w3_sub: 'Estimated release: Nov 30, 2026',
    hub_w3_badge: 'Low Slots Left',
    hub_u3_btn: 'Track Your Pre-Order Code',
    // Workflow & Guarantees Section
    wf_eyebrow: '100% TRANSPARENCY &amp; PEACE OF MIND',
    wf_title: 'OFFICIAL PRE-ORDER WORKFLOW &amp; GUARANTEES',
    wf_desc: 'Transparent 4-step ordering &amp; pre-order process with instant 24/7 PayOS VietQR verification and 48-hour unboxing warranty.',
    wf_col1_title: '4 Easy Order &amp; Pre-Order Steps',
    wf_col1_sub: 'Automated 24/7 — Clear live status updates',
    wf_s1_title: 'Pick Model &amp; Deposit 30% or Pay Full 100%',
    wf_s1_desc: 'Choose Box or Blister Card, apply vouchers, and generate a PayOS VietQR directly on the site or via AI Chat.',
    wf_s2_title: 'Instant PayOS VietQR Auto-Approval',
    wf_s2_desc: 'PostgreSQL (Supabase) verifies your transfer 24/7 within the 5-minute QR window and locks your stock immediately.',
    wf_s3_title: '3-Layer Packing &amp; Auto SPX Tracking',
    wf_s3_desc: '3-layer shockproof bubble wrap + rigid carton. Once SPX tracking is issued, Bé Bot AI automatically messages you.',
    wf_s4_title: 'SPX Express Delivery or Bien Hoa Pickup',
    wf_s4_desc: 'Nationwide SPX Express delivery (COD balance) or 0đ pickup at Bien Hoa Showroom with a 7-day hold.',
    wf_col2_title: '4 Golden Collector Guarantees',
    wf_col2_sub: 'Die-cast 1:64 collector protection standards',
    wf_g1_title: '100% Authentic Factory Sealed',
    wf_g1_desc: 'Official distribution of TSM-Model (MINI GT), Pop Race, and Kaido House with anti-counterfeit seals.',
    wf_g2_title: '3-Layer Shockproof Corner-Mint Packing',
    wf_g2_desc: 'Multi-direction bubble wrap + rigid outer carton keeping paper boxes and blister cards safe via SPX.',
    wf_g3_title: 'Fair Global 1/24 Secret Chase Odds',
    wf_g3_desc: 'Factory-sealed inventory with zero cherry-picking, preserving your genuine chance at Chrome / Raw Chase cars.',
    wf_g4_title: '48h Unbox Warranty &amp; 100% Deposit Refund',
    wf_g4_desc: '48-hour exchange/support with uncut unbox video for major damage; 100% fee-free refund if manufacturer cancels.',
    wf_strip_title: '48-Hour Collector Warranty &amp; Return Policy',
    wf_strip_desc: 'Record an uncut unboxing video upon SPX delivery to guarantee 100% transparent replacement or refund protection.',
    wf_strip_btn: 'View Warranty Policy',
    // Newsletter
    nl_eyebrow: 'NEVER MISS A RARE DROP',
    nl_title: 'SUBSCRIBE FOR NEXT PRE-ORDER WAVE ALERTS',
    nl_desc: 'Pick the model series you collect to receive exact pre-order schedules, Box / Card pricing, and member offers.',
    nl_pick_label: 'Topics you care about:',
    nl_t_preorder: 'New Pre-Order',
    nl_t_lbwk: 'Liberty Walk LBWK',
    nl_t_f1: 'Formula 1',
    nl_t_ao: 'AO Racing / GT3',
    nl_t_promo: 'Deals &amp; Vouchers',
    nl_input_label: 'Email for pre-order schedules &amp; new wave alerts',
    nl_trust_note: '<i class="fa-solid fa-circle-check"></i> No spam — matched to your topics, re-subscribing updates your latest wave automatically.',
    nl_placeholder: 'Enter email for updates...',
    nl_btn: 'Subscribe',
    // Cart Drawer
    cart_drawer_title: 'Collector Pre-Order Cart',
    cart_drawer_sub: '7-Day Showroom Hold • 100% Factory Sealed',
    cart_sum_total: '<i class="fa-solid fa-tags"></i> Total Order Value:',
    cart_sum_deposit: '<i class="fa-solid fa-shield-halved"></i> Required Deposit (30%):',
    cart_sum_remain: '<i class="fa-solid fa-hand-holding-dollar"></i> Balance on Delivery (70%):',
    cart_btn_checkout: 'Proceed to Checkout Now',
    // Footer
    ft_about_text: '<strong>MINI GT STORE BIEN HOA</strong> — Authorized distributor of official 1:64 die-cast scale models from TrueScale Miniatures (TSM-Model), Pop Race and Kaido House in Vietnam.',
    ft_col2_title: 'Collections',
    ft_col3_title: 'Customer Care',
    ft_link_track: 'Track Order &amp; SPX Status',
    ft_link_wf: 'Pre-Order Slot Workflow',
    ft_link_warranty: 'Warranty &amp; Return Policy',
    ft_link_chase: '1/24 Secret Chase Guide',
    ft_link_account: 'Member Account &amp; Orders',
    mark_all_read: 'Mark all as read',
    ft_col4_title: 'Payment &amp; System',
    ft_col4_desc: 'Real-time inventory &amp; order sync on PostgreSQL (Supabase). Instant 24/7 PayOS VietQR confirmation and nationwide SPX Express delivery.',
    // Warranty Modal
    wp_badge: 'COLLECTOR 1:64 PROTECTION',
    wp_title: 'Model &amp; Box Warranty &amp; Return Policy',
    wp_sub: 'Applies to all SPX Express deliveries and direct Showroom Bien Hoa pickups.',
    wp_r1_title: '1. Free Replacement / Support (within 48 hours)',
    wp_r1_i1: 'Wrong SKU, wrong edition (Box / Card), or missing items compared to your confirmed order.',
    wp_r1_i2: 'Major factory defects: missing mirrors, wheels, wing, broken axle, or major paint flaw.',
    wp_r1_i3: 'Severely crushed paper box or blister card caused during SPX Express transit.',
    wp_r2_title: '2. Required Condition — Uncut 48h Unboxing Video',
    wp_r2_desc: 'Please record a <strong>continuous, unedited video</strong> showing the sealed parcel and SPX waybill through unboxing and inspection, and send it to Zalo <strong>0981.903.400</strong> or AI Chat within <strong>48 hours</strong> of delivery.',
    wp_r3_title: '3. Standard Global 1:64 Die-Cast Exclusions',
    wp_r3_i1: 'Micro mass-production tolerances (tiny decal offset, minor baseplate scuffs).',
    wp_r3_i2: 'Items already unsealed for display, user drop damage, or claims without an unboxing video.',
    wp_r4_title: '4. Pre-Order &amp; Showroom Pickup Guarantee',
    wp_r4_desc: '<strong>100% fee-free deposit refund</strong> if TSM-Model / Pop Race cancels production or misses commitment. Showroom Bien Hoa pickups can inspect outer box/card condition before paying the balance.',
    wp_btn_chat: 'Ask Bé Bot AI / Open Claim',
    wp_btn_zalo: 'Zalo Support: 0981.903.400'
  },
  vi: {
    // Topbar & Navigation
    topbar_ticker: 'Đợt mở đặt trước toàn cầu: <strong>Liberty Walk LBWK, GT3 IMSA, F1 Las Vegas &amp; Secret Chase</strong> | <i class="fa-regular fa-clock" style="font-size:11px; margin-left:4px;"></i> Hạn chốt đợt cọc: <strong>30/10/2026</strong>',
    topbarLeft: '<i class="fa-solid fa-shield-halved" style="color:#e11d48; margin-right:4px;"></i> Đại lý phân phối <strong>TSM-Model (MINI GT) 1:64</strong> Chính Hãng tại Biên Hòa • Đầy đủ bản Box &amp; Vỉ Card Blister',
    topbarTrackBtn: '<i class="fa-solid fa-magnifying-glass-location"></i> Tra cứu đơn cọc',
    topbarOrdersBtn: '<i class="fa-solid fa-box-archive"></i> Đơn hàng của tôi (SPX)',
    topbarThemeLabel: '<i class="fa-solid fa-circle-half-stroke"></i> Chế độ giao diện',
    topbarLangLabel: '<i class="fa-solid fa-language"></i> Ngôn ngữ (VN / EN)',
    nav_admin: 'Quản trị Store',
    nav_track: 'Tra cứu đơn hàng',
    nav_guide: 'Cẩm nang 1:64',
    nav_home: 'Trang chủ',
    nav_preorder: 'Pre-Order 2026',
    nav_lbwk: 'Liberty Walk LBWK',
    nav_gt3: 'IMSA GT3 &amp; F1',
    nav_chase: 'Secret Chase',
    nav_hub: 'Tiện ích 1:64',
    btnSignIn: 'Đăng nhập',
    btn_signin: 'Đăng nhập',
    search_placeholder: 'Tìm tên xe, mã MGT...',
    searchPlaceholder: 'Tìm tên xe, mã MGT...',
    settings_title: '<i class="fa-solid fa-sliders"></i> Cài Đặt Hiển Thị',
    settings_theme: 'Giao diện',
    settings_lang: 'Ngôn ngữ',
    theme_light_short: 'Sáng',
    theme_dark_short: 'Tối',
    navAll: 'Tất Cả Xe',
    navPreOrder: 'Pre-Order 2026',
    navLbwk: 'Liberty Walk',
    navGt3: 'GT3 & F1 Paddock',
    navBoxSets: 'Box Sets',
    navGuide: 'Cẩm Nang 1:64',
    navShowroom: 'Showroom',
    btnMyOrders: 'Đơn của tôi',
    btnCart: 'Giỏ cọc',
    mob_home: 'Trang chủ',
    mob_catalog: 'Kho Xe',
    mob_orders: 'Đơn SPX',
    mob_cart: 'Giỏ cọc',
    mobHome: 'Trang chủ',
    mobCatalog: 'Kho xe 1:64',
    mobLbwk: 'LBWK & GT3',
    mobOrders: 'Đơn hàng',
    mobCart: 'Giỏ cọc',
    drawer_sec_explore: 'DANH MỤC KHÁM PHÁ',
    drawer_sec_tools: 'TIỆN ÍCH &amp; ĐƠN MUA',
    drawer_wishlist: 'Danh sách yêu thích',
    drawer_sec_support: 'HỖ TRỢ TRỰC TIẾP',
    // Hero Hotspots & Slides
    hs_view_now: 'Xem ngay ➔',
    hs_in_stock: 'Sẵn kho ➔',
    s1Tag: '<span class="pulse-dot"></span> BỘ SƯU TẬP MINI GT 2026 • ĐẦY ĐỦ BẢN BOX & CARD BLISTER',
    s1Title: 'THẾ GIỚI MÔ HÌNH<br>MINI GT 1:64 BIÊN HÒA',
    s1Desc: 'Tùy chọn <strong>Hộp Giấy (Box)</strong> tiết kiệm hoặc <strong>Vỉ Nhựa (Card Blister)</strong> trưng bày cao cấp — Giảm giá trừ trực tiếp % trên từng mẫu xe.',
    s1BtnBuy: 'Khám phá kho xe 1:64 &rarr;',
    s1BtnTrack: '<i class="fa-solid fa-magnifying-glass"></i> Tra cứu đơn cọc',
    s1PanelBadge: '🔥 MẪU HOT NHẬN CỌC • CHỌN BOX / CARD',
    s1PanelTitle: 'ĐẶT CỌC GIỮ SLOT SỚM',
    s1CountdownLabel: '⏰ Thời gian chốt sổ đợt cọc hiện tại:',
    // Hero Slide 2
    s2_badge: '<i class="fa-solid fa-shield-halved"></i> LIBERTY WALK OFFICIAL LICENSED',
    s2_title: 'NISSAN SILVIA S15 LB-SUPER SILHOUETTE',
    s2_desc: 'Phiên bản độ thân rộng Widebody chính thức từ <strong>LB★WORKS Japan</strong>. Thiết kế khí động học Group 5 đặc trưng với vòm bánh tán đinh, cánh gió đuôi lớn và hai tùy chọn đóng gói <strong>Hộp Giấy (Box)</strong> hoặc <strong>Vỉ Nhựa (Blister Card)</strong>.',
    s2_pack_box: '<i class="fa-solid fa-box"></i> Bản Box: <strong>320.000đ</strong>',
    s2_pack_card: '<i class="fa-solid fa-shield-halved"></i> Bản Card: <strong>370.000đ</strong>',
    s2_btn1: 'Khám phá LB★WORKS ➔',
    s2_btn2: 'Xem chi tiết S15 #465',
    s2Tag: '<i class="fa-solid fa-star"></i> WATARU KATO • NAGOYA WIDEBODY 1:64',
    s2Title: 'CHUYÊN TRANG<br>LIBERTY WALK LB★WORKS',
    s2Desc: 'Quy tụ Nissan S15 Super Silhouette, GT-R R35 Type 2, Lamborghini Countach & Ferrari F40 LBWK chuẩn tỉ lệ 1:64 nguyên seal Box & Card.',
    s2BtnExplore: '<i class="fa-solid fa-bolt"></i> Xem bộ sưu tập LBWK &rarr;',
    s2BtnAll: 'Lọc toàn bộ xe LBWK',
    // Hero Slide 3
    s3_badge: '<i class="fa-solid fa-flag-checkered"></i> OFFICIAL FORMULA 1 COLLECTION',
    s3_title: 'ORACLE RED BULL RACING F1 — MAX VERSTAPPEN #1',
    s3_desc: 'Tái hiện mẫu xe vô địch thế giới Oracle Red Bull Racing RB18 / RB19 tỷ lệ 1:64 chuẩn xác: Cánh gió trước sau nhiều tầng, lốp Pirelli P-Zero và tem đấu bản quyền chính hãng từ MINI GT.',
    s3_pack_box: '<i class="fa-solid fa-box"></i> Bản Box: <strong>738.000đ</strong> (-10%)',
    s3_pack_card: '<i class="fa-solid fa-shield-halved"></i> Bản Card: <strong>972.000đ</strong> (-10%)',
    s3_btn1: 'Xem Red Bull RB18 #1 ➔',
    s3_btn2: 'Bộ sưu tập F1 Series',
    s3Tag: '🏆 ĐỘI ĐUA VÔ ĐỊCH FORMULA 1 ORACLE RED BULL RACING',
    s3Title: 'ORACLE RED BULL<br>F1 RB18 & RB19 MAX #1',
    s3Desc: 'Tái hiện cỗ máy vô địch F1 Oracle Red Bull Racing RB18 / RB19 của Max Verstappen #1 & Sergio Perez #11 kèm đội ngũ Pit Crew 1:64.',
    s3BtnF1: '<i class="fa-solid fa-flag-checkered"></i> Săn ngay F1 Red Bull &rarr;',
    s3BtnBox: 'Xem Collector Box Sets',
    // Hero Slide 4
    s4_badge: '<i class="fa-solid fa-trophy"></i> IMSA WEATHERTECH GTD PRO • AO RACING',
    s4_title: 'PORSCHE 911 GT3 R: REXY • ROXY • SKELETON',
    s4_desc: 'Trọn bộ 3 mẫu Porsche 911 GT3 R được săn đón nhất của đội đua AO Racing: Khủng long xanh <strong>Rexy #80</strong>, Khủng long hồng <strong>Roxy #77</strong> và bản giới hạn <strong>Skeleton #77</strong> Petit Le Mans. Có đầy đủ tùy chọn <strong>Box</strong> và <strong>Blister Card</strong>.',
    s4_btn1: 'Xem Bộ 3 AO Racing ➔',
    s4_btn2: 'Lọc xe AO Racing',
    s4Tag: '🦖 AO RACING IMSA GTD PRO • PORSCHE 911 GT3 R (992)',
    s4Title: 'BỘ BA REXY • ROXY<br>& SKELETON TRỨ DANH',
    s4Desc: 'Sưu tầm trọn bộ 3 siêu phẩm Porsche 911 GT3 R đội đua AO Racing: Khủng long xanh #80 Rexy, Khủng long hồng #77 Roxy và #77 Skeleton.',
    s4BtnRexy: '<i class="fa-solid fa-dragon"></i> Săn trọn bộ Rexy • Roxy • Skeleton &rarr;',
    s4BtnGt3: 'Khám phá GT3 Paddock',
    // Countdown Box
    countdown_title: 'HỆ THỐNG ĐẶT TRƯỚC TOÀN CẦU TSM-MODEL &amp; POP RACE',
    countdown_sub_prefix: 'Đợt mở đặt trước xe mô hình giới hạn:',
    countdown_sub: 'Đợt mở đặt trước xe mô hình giới hạn: <strong>Dự kiến giao Tháng 12/2026</strong>',
    cd_days: 'NGÀY',
    cd_hours: 'GIỜ',
    cd_mins: 'PHÚT',
    cd_secs: 'GIÂY',
    countdown_btn: 'Đặt cọc giữ mẫu ngay',
    marquee_spx: '<i class="fa-solid fa-truck-fast"></i> SPX EXPRESS ĐÓNG GÓI CHỐNG SỐC 4 LỚP',
    // Catalogue & Filter Pills
    catalog_eyebrow: 'CATALOGUE CHÍNH HÃNG 1:64 DIE-CAST (BOX &amp; BLISTER CARD)',
    catalog_title: 'BỘ SƯU TẬP XE MÔ HÌNH CHÍNH HÃNG 2026',
    catalog_desc: 'Tùy chọn linh hoạt giữa <strong>Bản Box (Hộp giấy tiết kiệm 40k–100k)</strong> và <strong>Bản Card (Vỉ nhựa Blister sưu tầm)</strong>. Giá ưu đãi giảm trực tiếp theo % niêm yết.',
    catalogTitle: 'KHO XE MÔ HÌNH TỈ LỆ 1:64 CHÍNH HÃNG',
    catalogSub: 'Chọn nhanh phiên bản Hộp giấy (Box) hoặc Vỉ nhựa (Card) ngay trên từng mẫu xe — Giá ưu đãi đã trừ trực tiếp % giảm giá',
    filter_all: 'Tất cả mô hình',
    filter_bestseller: 'Bán chạy nhất',
    filter_instock: 'Còn hàng',
    filter_preorder: 'Pre-Order Đợt Mới',
    filter_lbwk: 'Liberty Walk LBWK',
    filter_chase: 'Secret Chase Car',
    filter_f1: 'Formula 1 Series',
    filter_boxsets: 'Box Sets &amp; Combo',
    filter_aoracing: 'AO Racing GT3',
    pillAll: 'Tất cả mô hình',
    pillBestSeller: 'Bán chạy nhất',
    pillInStock: 'Còn hàng',
    pillPreOrder: 'Pre-Order Đợt Mới',
    pillLbwk: 'Liberty Walk LBWK',
    pillChase: 'Secret Chase Car',
    pillF1: 'Formula 1 Series',
    pillBoxSets: 'Box Sets & Combo',
    pillAoRacing: 'AO Racing GT3',
    // Toolbar & Sort
    toolbar_filtering: 'Đang lọc:',
    toolbar_brand: 'Hãng:',
    brand_all: 'Tất cả hãng xe',
    toolbar_sort: 'Sắp xếp:',
    sort_default: 'Mặc định (Nổi bật nhất)',
    sort_price_asc: 'Giá: Thấp đến Cao ↗',
    sort_price_desc: 'Giá: Cao đến Thấp ↘',
    sort_name_asc: 'Tên: A ➔ Z',
    sort_name_desc: 'Tên: Z ➔ A',
    sort_newest: 'Mới nhất 2026',
    sort_bestselling: 'Bán chạy nhất',
    // Common Action Buttons
    btn_details: 'Chi tiết',
    btn_buy_now: 'Mua ngay',
    btn_view_car: 'Xem xe',
    btn_preorder_deposit: 'Đặt cọc',
    // LBWK Section
    lbwk_title: 'BỘ SƯU TẬP BẢN ĐỘ <span>LIBERTY WALK (LB★WORKS)</span> 1:64',
    lbwk_desc: 'Khám phá di sản độ xe thân rộng của Wataru Kato: Vòm bánh xe đinh tán cơ bắp (Overfenders), gầm hạ sát mặt đường và cánh gió GT khí động học trên từng mẫu mô hình kim loại 1:64.',
    lbwk_s15_desc: 'Cảm hứng thiết kế từ huyền thoại đua Group 5 thập niên 80 kết hợp kỹ thuật chế tác diecast của MINI GT: Nắp ca-pô xẻ rãnh thoát nhiệt, vòm bánh đúc liền thân và mâm 5 chấu thể thao.',
    lbwk_chip_scale: '<i class="fa-solid fa-car-side"></i> Tỷ lệ 1:64 (~7.3 cm)',
    lbwk_price_from: 'Giá từ (Bản Box):',
    lbwk_mini1_sub: 'Bodykit vòm bánh rộng tán đinh + Cánh gió GT Swan-Neck',
    lbwk_mini2_sku: '#MGT01055-LW • BẢN VỈ BLISTER CARD',
    lbwk_mini2_title: 'LB★WORKS Huracán GT (Bản Vỉ Treo Tường)',
    lbwk_mini2_sub: 'Đóng gói vỉ nhựa bảo vệ cứng kèm Card Art sưu tầm nguyên seal',
    lbwk_mini3_sub: 'Phiên bản kỷ niệm màn trình diễn drift tại lễ hội tốc độ Anh Quốc',
    lbwk_btn_all: 'Xem tất cả xe LB★WORKS',
    // GT3 Paddock & 3 Dino Cards
    ao_banner_title: 'Bộ Sưu Tập Khủng Long Đường Đua IMSA GTD PRO',
    ao_banner_desc: 'Hình ảnh thực tế bộ đôi Porsche 911 GT3 R <strong>Rexy #80</strong> &amp; <strong>Roxy #77</strong> cùng phiên bản giới hạn <strong>Skeleton #77</strong> Petit Le Mans.',
    ao_banner_btn: 'Lọc trọn bộ AO Racing',
    rexy_status: 'Sẵn kho Biên Hòa',
    rexy_desc: 'Phiên bản khủng long xanh T-Rex vô địch Sebring 12h &amp; Daytona. Thân hợp kim kẽm, lốp cao su gai, gương mềm chống gãy. Tùy chọn Hộp Giấy (Box) hoặc Vỉ Nhựa (Card Blister).',
    pack_box_save_label: 'Bản Hộp Giấy (Box Tiết Kiệm)',
    roxy_status: 'Đang giảm -5%',
    roxy_desc: 'Phiên bản khủng long hồng Roxy tại chặng Virginia &amp; Road America. Sơn hồng Magenta kết hợp gai lưng xanh chuẩn xác, lốp cao su thể thao.',
    roxy_pack_label: 'Bản Hộp Giấy (-5% Chiết Khấu)',
    ske_status: 'Pre-Order (Cọc 117.000đ)',
    ske_desc: 'Bản giới hạn Halloween Petit Le Mans với đồ họa bộ xương khủng long Rexy sắc nét trên nền đen mờ độc bản. Suất cọc chỉ 30% giữ trọn vẹn giá gốc.',
    // Secret Chase Section
    chase_badge: '<i class="fa-solid fa-crown"></i> ĐẶC QUYỀN NHÀ SƯU TẦM CHUYÊN NGHIỆP',
    chase_title: 'BÍ MẬT XE &ldquo;SECRET CHASE&rdquo; 1/24 LÀ GÌ?',
    chase_desc: 'Trong mỗi thùng tiêu chuẩn 24 xe xuất xưởng từ hãng <strong>Pop Race</strong> hoặc <strong>MINI GT</strong>, nhà sản xuất chỉ trộn lẫn duy nhất <strong>01 chiếc Chase Car đặc biệt</strong> (mạ Chrome sáng gương, phôi thép không sơn Raw Metal hoặc tem sơn riêng).',
    chase_b1_title: 'Giá trị sưu tầm cao gấp 2 đến 5 lần',
    chase_b1_desc: 'Được giới collector quốc tế săn đón nhờ số lượng phát hành giới hạn theo tỉ lệ 1/24.',
    chase_b2_title: 'Nguyên seal Box &amp; Blister chính hãng',
    chase_b2_desc: 'Đầy đủ tem chống giả TSM-Model / Pop Race và hộp bảo vệ chuyên dụng.',
    chase_btn: 'Xem các mẫu Secret Chase trong đợt này',
    // Collector Hub Section
    hub_eyebrow: 'CHUẨN MỰC DÀNH RIÊNG CHO NGƯỜI CHƠI MÔ HÌNH 1:64',
    hub_title: 'TIỆN ÍCH ĐẶC QUYỀN COLLECTOR 1:64 DIE-CAST',
    hub_desc: 'Tích hợp các công cụ chuyên sâu chuẩn hệ thống phân phối mô hình MINI GT &amp; Pop Race quốc tế: Quy chuẩn kích thước 1:64, Nhận tại Showroom Biên Hòa (0đ, giữ xe 7 ngày), Thanh toán PayOS VietQR 24/7 và Theo dõi lịch tàu cập bến.',
    hub_u1_tag: 'CHUẨN KÍCH THƯỚC &amp; QUY CÁCH',
    hub_u1_title: 'Cẩm Nang Tỉ Lệ 1:64 Chuẩn',
    hub_u1_ruler_sub: 'Kích thước thực tế mô hình 1:64 (Nằm gọn lòng bàn tay)',
    hub_u1_ruler_val: 'Chiều dài: 7.0 cm – 7.8 cm',
    hub_u1_b1: '<strong><i class="fa-solid fa-box" style="margin-right:4px; color:#3b82f6;"></i> Hộp Giấy (Paper Box):</strong> Nhỏ gọn, có khay nhựa trong suốt, dễ lấy xe trưng bày diorama.',
    hub_u1_b2: '<strong><i class="fa-solid fa-shield-halved" style="margin-right:4px; color:#ec4899;"></i> Vỉ Nhựa (Blister Pack):</strong> Ép seal nhựa cứng + Bìa Card Art lớn, chống cấn góc tuyệt đối.',
    hub_u1_b3: '<strong><i class="fa-solid fa-gem" style="margin-right:4px; color:#06b6d4;"></i> Hộp Acrylic (Collector Case):</strong> Gồm đế trưng bày + nắp mica chống bụi (Pop Race / Trends Hobby).',
    hub_u2_tag: 'GIAO NHẬN &amp; BẢO VỆ HỘP',
    hub_u2_title: 'Giữ Xe Showroom &amp; PayOS VietQR 24/7',
    hub_u2_desc: 'Bạn có thể chọn <strong>Nhận trực tiếp tại Showroom Biên Hòa (0đ phí ship)</strong> ở bước Thanh toán, hẹn ngày đến lấy (giữ xe tối đa <strong>7 ngày</strong>) hoặc giao tận nơi qua <strong>SPX Express</strong> toàn quốc.',
    hub_u2_box_title: '<i class="fa-solid fa-shield-cat" style="color:#e10600;"></i> Đóng gói chống sốc 3 lớp chuẩn Collector:',
    hub_u2_box_desc: 'Bọc xốp nổ + thùng carton cứng bảo vệ góc hộp giấy &amp; vỉ Blister an toàn khi vận chuyển toàn quốc qua SPX Express.',
    hub_u2_btn: 'Mở giỏ hàng &amp; Đặt xe ngay',
    hub_u3_tag: 'LỊCH TÀU VỀ KHO BIÊN HÒA',
    hub_u3_title: 'Tiến Độ Container Pre-Order',
    hub_w1_sub: 'Cảng Hồng Kông ➔ Kho Biên Hòa',
    hub_w1_badge: 'Đã cập kho',
    hub_w2_sub: 'Dự kiến trả hàng: 20/11/2026',
    hub_w2_badge: 'Đang nhận cọc',
    hub_w3_sub: 'Dự kiến trả hàng: 30/11/2026',
    hub_w3_badge: 'Sắp hết slot',
    hub_u3_btn: 'Tra cứu mã đơn Pre-Order của bạn',
    // Workflow & Guarantees Section
    wf_eyebrow: 'MINH BẠCH &amp; AN TÂM TUYỆT ĐỐI',
    wf_title: 'QUY TRÌNH &amp; CAM KẾT ĐẶT CỌC CHÍNH HÃNG',
    wf_desc: 'Quy trình đặt xe &amp; Pre-Order 4 bước minh bạch, thanh toán PayOS VietQR tự duyệt tức thì và bảo hành đổi trả 48 giờ bảo chứng quyền lợi mọi nhà sưu tập.',
    wf_col1_title: '4 Bước Đặt Xe &amp; Pre-Order An Tâm',
    wf_col1_sub: 'Tự động hóa 24/7 — Minh bạch từng trạng thái',
    wf_s1_title: 'Chọn mẫu &amp; Cọc 30% hoặc Thanh toán Full 100%',
    wf_s1_desc: 'Chọn bản Box hoặc Vỉ Card yêu thích, áp mã giảm giá và tạo mã QR PayOS trực tiếp trên web hoặc qua Bé Bot AI.',
    wf_s2_title: 'PayOS VietQR Tự Duyệt Tức Thì',
    wf_s2_desc: 'Hệ thống PostgreSQL (Supabase) đối soát giao dịch 24/7 trong 5 phút, cấp mã đơn và giữ xe ngay lập tức.',
    wf_s3_title: 'Đóng Gói 3 Lớp &amp; Báo Mã SPX Tự Động',
    wf_s3_desc: 'Bọc xốp nổ chống sốc 3 lớp, thùng carton cứng. Ngay khi lên vận đơn SPX, Bé Bot AI tự nhắn mã theo dõi cho bạn.',
    wf_s4_title: 'Nhận Xe SPX hoặc Ghé Showroom Biên Hòa',
    wf_s4_desc: 'Giao tận nơi SPX Express (COD phần còn lại) hoặc nhận trực tiếp tại Showroom Biên Hòa (0đ ship, giữ xe 7 ngày).',
    wf_col2_title: '4 Cam Kết Vàng &amp; Bảo Hành Collector',
    wf_col2_sub: 'Tiêu chuẩn bảo vệ người chơi mô hình die-cast 1:64',
    wf_g1_title: '100% Chính Hãng Nguyên Seal Nhà Máy',
    wf_g1_desc: 'Phân phối chuẩn hãng TSM-Model (MINI GT), Pop Race và Kaido House. Nguyên seal, đầy đủ tem chống giả.',
    wf_g2_title: 'Đóng Gói Chống Sốc 3 Lớp Bảo Vệ Góc Hộp',
    wf_g2_desc: 'Bọc xốp nổ đa chiều kết hợp thùng carton cứng bảo vệ góc hộp giấy &amp; vỉ Blister an toàn suốt hành trình SPX.',
    wf_g3_title: 'Cơ Chế Săn Xe Secret Chase 1/24 Minh Bạch',
    wf_g3_desc: 'Hàng nguyên seal xuất xưởng không qua lựa trước, bảo toàn cơ hội mở trúng phiên bản Chase hiếm mạ Chrome / Raw.',
    wf_g4_title: 'Bảo Hành Unbox 48h &amp; Hoàn Cọc 100%',
    wf_g4_desc: 'Hỗ trợ đổi trả trong 48h nếu có video unbox lỗi nặng/móp hộp; hoàn 100% cọc không phí nếu hãng hủy lịch sản xuất.',
    wf_strip_title: 'Chính Sách Bảo Hành &amp; Đổi Trả Collector 48 Giờ',
    wf_strip_desc: 'Quay video mở hộp liền mạch khi nhận hàng SPX để được bảo vệ quyền lợi đổi mới hoặc hoàn tiền minh bạch 100%.',
    wf_strip_btn: 'Xem Chính Sách Bảo Hành',
    // Newsletter
    nl_eyebrow: 'KHÔNG BỎ LỠ MẪU HIẾM',
    nl_title: 'ĐĂNG KÝ NHẬN THÔNG BÁO MỞ CỌC ĐỢT KẾ TIẾP',
    nl_desc: 'Chọn nhóm xe bạn quan tâm để nhận đúng lịch mở cọc, giá Box / Card và ưu đãi thành viên qua email.',
    nl_pick_label: 'Chủ đề bạn quan tâm:',
    nl_t_preorder: 'Pre-Order Đợt Mới',
    nl_t_lbwk: 'Liberty Walk LBWK',
    nl_t_f1: 'Formula 1',
    nl_t_ao: 'AO Racing / GT3',
    nl_t_promo: 'Ưu Đãi &amp; Voucher',
    nl_input_label: 'Email nhận lịch mở cọc &amp; thông báo đợt mới',
    nl_trust_note: '<i class="fa-solid fa-circle-check"></i> Không spam — gửi đúng chủ đề đã chọn, quay lại đăng ký sẽ tự cập nhật đợt mới.',
    nl_placeholder: 'Nhập địa chỉ email nhận tin...',
    nl_btn: 'Đăng Ký',
    // Cart Drawer
    cart_drawer_title: 'Giỏ Đặt Cọc Mô Hình',
    cart_drawer_sub: 'Giữ xe Showroom 7 ngày • 100% Nguyên seal chính hãng',
    cart_sum_total: '<i class="fa-solid fa-tags"></i> Tổng giá trị đơn xe:',
    cart_sum_deposit: '<i class="fa-solid fa-shield-halved"></i> Tiền cọc giữ mẫu (30%):',
    cart_sum_remain: '<i class="fa-solid fa-hand-holding-dollar"></i> Còn lại khi nhận xe (70%):',
    cart_btn_checkout: 'Tiến Hành Đặt Cọc Ngay',
    // Footer
    ft_about_text: '<strong>MINI GT STORE BIÊN HÒA</strong> — Đại lý chuyên phân phối mô hình xe die-cast 1:64 bản quyền chính thức từ TrueScale Miniatures (TSM-Model), Pop Race và Kaido House tại Việt Nam.',
    ft_col2_title: 'Bộ Sưu Tập',
    ft_col3_title: 'Chăm Sóc Khách Hàng',
    ft_link_track: 'Tra cứu tiến độ đơn &amp; SPX',
    ft_link_wf: 'Quy trình giữ slot Pre-Order',
    ft_link_warranty: 'Chính sách bảo hành &amp; đổi trả',
    ft_link_chase: 'Cơ chế săn Secret Chase',
    ft_link_account: 'Tài khoản &amp; Đơn mua',
    mark_all_read: 'Đánh dấu tất cả đã đọc',
    ft_col4_title: 'Thanh Toán &amp; Hệ Thống',
    ft_col4_desc: 'Đồng bộ kho &amp; đơn hàng thời gian thực trên nền tảng PostgreSQL (Supabase). Hỗ trợ quét mã PayOS VietQR 24/7 tự động xác nhận tức thì và giao hàng SPX Express toàn quốc.',
    // Warranty Modal
    wp_badge: 'BẢO CHỨNG COLLECTOR 1:64',
    wp_title: 'Chính Sách Bảo Hành &amp; Đổi Trả Hộp Xe',
    wp_sub: 'Áp dụng cho toàn bộ đơn hàng giao qua SPX Express và nhận trực tiếp tại Showroom MINI GT Biên Hòa.',
    wp_r1_title: '1. Trường hợp được đổi mới / hỗ trợ miễn phí (trong 48 giờ)',
    wp_r1_i1: 'Giao nhầm mã xe, sai phiên bản (Box / Card) hoặc thiếu số lượng so với đơn đã duyệt.',
    wp_r1_i2: 'Lỗi nhà sản xuất nghiêm trọng: thiếu gương, bánh xe, cánh gió, gãy trục hoặc lỗi sơn mảng lớn.',
    wp_r1_i3: 'Hộp giấy hoặc vỉ Blister bị móp vỡ nặng trong quá trình vận chuyển SPX Express.',
    wp_r2_title: '2. Điều kiện bắt buộc — Video Unbox liền mạch trong 48h',
    wp_r2_desc: 'Quý khách vui lòng quay video <strong>không cắt ghép</strong> từ lúc kiện hàng còn nguyên băng keo &amp; thấy rõ mã vận đơn SPX cho tới khi mở kiểm tra xe, sau đó gửi về Zalo <strong>0981.903.400</strong> hoặc khung Chat AI trong vòng <strong>48 giờ</strong> kể từ khi nhận hàng.',
    wp_r3_title: '3. Ngoại lệ theo tiêu chuẩn Die-Cast 1:64 toàn cầu',
    wp_r3_i1: 'Sai số siêu nhỏ đặc thù sản xuất hàng loạt (lệch decal/tem li ti, vết xước nhẹ ở mặt đáy gầm xe).',
    wp_r3_i2: 'Sản phẩm đã tháo seal trưng bày, rơi vỡ do tác động người dùng hoặc không có video unbox kèm theo.',
    wp_r4_title: '4. Cam kết Pre-Order &amp; Nhận xe tại Showroom',
    wp_r4_desc: 'Hoàn <strong>100% tiền cọc</strong> không mất phí nếu hãng TSM-Model / Pop Race hủy lịch sản xuất hoặc trễ hạn cam kết. Khách nhận xe trực tiếp tại Showroom Biên Hòa được kiểm tra ngoại quan hộp/vỉ trước khi thanh toán phần còn lại.',
    wp_btn_chat: 'Hỏi Bé Bot AI / Gửi khiếu nại',
    wp_btn_zalo: 'Zalo Hỗ Trợ: 0981.903.400'
  }
};

function applySiteLanguage(lang, showFeedback = false) {
  currentSiteLang = lang === 'en' ? 'en' : 'vi';
  try { localStorage.setItem('minigt_lang', currentSiteLang); } catch (_) {}
  document.documentElement.setAttribute('lang', currentSiteLang);

  const isEn = currentSiteLang === 'en';
  const dict = I18N_TRANSLATIONS[currentSiteLang] || I18N_TRANSLATIONS.vi;

  // 1. Sync Topbar & Legacy Language Buttons
  const langBtn = document.getElementById('langToggleBtn');
  const langLabel = document.getElementById('langToggleLabel') || document.getElementById('langCodeLabel');
  const langFlagIcon = document.getElementById('langFlagIcon');
  const topLangText = document.getElementById('topLangText');
  const topLangFlag = document.getElementById('topLangFlag');
  const mobLangBtn = document.getElementById('mobLangToggleBtn');

  if (langBtn) langBtn.classList.toggle('active', isEn);
  if (langLabel) langLabel.textContent = isEn ? 'EN' : 'VN';
  if (langFlagIcon) langFlagIcon.textContent = isEn ? '🇺🇸' : '🇻🇳';
  if (topLangText) topLangText.textContent = isEn ? 'EN' : 'VN';
  if (topLangFlag) topLangFlag.textContent = isEn ? '🇺🇸' : '🇻🇳';
  if (mobLangBtn) {
    mobLangBtn.innerHTML = isEn
      ? '<i class="fa-solid fa-globe"></i> Language: EN (Switch to VN)'
      : '<i class="fa-solid fa-globe"></i> Ngôn ngữ: VN / EN';
  }

  // 2. Sync Segmented Language Controls (Header Settings & Mobile Drawer)
  const segLangVi = document.getElementById('segLangVi');
  const segLangEn = document.getElementById('segLangEn');
  if (segLangVi && segLangEn) {
    segLangVi.classList.toggle('active', !isEn);
    segLangEn.classList.toggle('active', isEn);
    segLangVi.setAttribute('aria-pressed', (!isEn).toString());
    segLangEn.setAttribute('aria-pressed', isEn.toString());
  }

  const drawerLangVi = document.getElementById('drawerLangVi');
  const drawerLangEn = document.getElementById('drawerLangEn');
  if (drawerLangVi && drawerLangEn) {
    drawerLangVi.classList.toggle('active', !isEn);
    drawerLangEn.classList.toggle('active', isEn);
    drawerLangVi.setAttribute('aria-pressed', (!isEn).toString());
    drawerLangEn.setAttribute('aria-pressed', isEn.toString());
  }

  // 3. Translate all [data-i18n] elements
  document.querySelectorAll('[data-i18n]').forEach(el => {
    const key = el.getAttribute('data-i18n');
    if (key && dict[key] !== undefined) {
      el.innerHTML = dict[key];
    }
  });

  // 4. Translate all [data-i18n-placeholder] inputs
  document.querySelectorAll('[data-i18n-placeholder]').forEach(el => {
    const key = el.getAttribute('data-i18n-placeholder');
    if (key && dict[key] !== undefined) {
      el.placeholder = dict[key];
    }
  });

  // 5. Header Search Input & Action Tooltips
  const searchInput = document.getElementById('headerSearchInput');
  if (searchInput && (dict.search_placeholder || dict.searchPlaceholder)) {
    searchInput.placeholder = dict.search_placeholder || dict.searchPlaceholder;
  }
  const wishBtn = document.getElementById('headerWishlistBtn');
  if (wishBtn) wishBtn.setAttribute('title', isEn ? 'My Wishlist' : 'Danh sách xe yêu thích');
  const cartBtn = document.getElementById('headerCartBtn');
  if (cartBtn) cartBtn.setAttribute('title', isEn ? 'Shopping Cart' : 'Giỏ hàng mô hình');
  const settingsBtn = document.getElementById('headerSettingsBtn');
  if (settingsBtn) settingsBtn.setAttribute('title', isEn ? 'Display & Language Settings' : 'Cài đặt giao diện & ngôn ngữ');

  // 6. Filter Pills (Preserve .pill-count IDs & support both static and dynamic slugs)
  const pillMap = {
    all: dict.filter_all,
    bestseller: dict.filter_bestseller,
    best_seller: dict.filter_bestseller,
    in_stock: dict.filter_instock,
    pre_order: dict.filter_preorder,
    lbwk: dict.filter_lbwk,
    'liberty-walk': dict.filter_lbwk,
    chase: dict.filter_chase,
    partner: dict.filter_chase,
    f1: dict.filter_f1,
    'f1-racing': dict.filter_f1,
    box_sets: dict.filter_boxsets,
    'box-sets': dict.filter_boxsets,
    ao_racing: dict.filter_aoracing,
    'gt-racing': dict.filter_aoracing
  };
  document.querySelectorAll('.filter-pill').forEach(btn => {
    const fKey = btn.getAttribute('data-filter');
    if (fKey && pillMap[fKey]) {
      const icon = btn.querySelector('i');
      const countEl = btn.querySelector('.pill-count');
      const countHtml = countEl ? countEl.outerHTML : '';
      btn.innerHTML = `${icon ? icon.outerHTML + ' ' : ''}<span>${pillMap[fKey]}</span> ${countHtml}`;
    }
  });

  // 7. Re-sync dynamic components in the newly selected language
  applyThemeMode(currentThemeMode, false);
  applyStoreSettingsUI();
  updateUserHeaderUI();
  if (typeof syncChatRetentionBar === 'function') syncChatRetentionBar();
  if (document.getElementById('myOrdersModal')?.classList.contains('active')) {
    const myOrdContainer = document.getElementById('myOrdersModalContent');
    if (myOrdContainer) renderMyOrdersCenterUI(myOrdContainer);
  }
  renderDynamicBrandFilter();
  if (typeof allProducts !== 'undefined' && allProducts && allProducts.length > 0) {
    renderProductsGrid();
    renderPreOrderQuickRow();
    syncStaticShowcaseProducts();
    updateFilterCounts();
  } else if (typeof syncStaticShowcaseProducts === 'function') {
    syncStaticShowcaseProducts();
  }
  if (document.getElementById('quickViewModal')?.classList.contains('active') && activeQuickViewState && activeQuickViewState.productId) {
    openQuickView(activeQuickViewState.productId);
  }
  renderCartDrawer();

  if (showFeedback && typeof showToast === 'function') {
    showToast(
      isEn
        ? 'Language switched to English (EN) 🌐'
        : 'Đã chuyển ngôn ngữ sang Tiếng Việt (VN) 🇻🇳',
      'info'
    );
  }
}

function setSiteLanguage(lang, showFeedback = true) {
  applySiteLanguage(lang, showFeedback);
}
window.setSiteLanguage = setSiteLanguage;

function toggleSiteLanguage() {
  applySiteLanguage(currentSiteLang === 'vi' ? 'en' : 'vi', true);
}
window.toggleSiteLanguage = toggleSiteLanguage;

function checkUrlHashProduct() {
  try {
    let pId = null;
    const hash = window.location.hash;
    if (hash && hash.startsWith('#product-')) {
      pId = parseInt(hash.replace('#product-', ''), 10);
    } else {
      const params = new URLSearchParams(window.location.search);
      const pParam = params.get('product');
      if (pParam) pId = parseInt(pParam, 10);
    }
    if (pId) {
      setTimeout(() => {
        openQuickView(pId);
        const cardEl = document.querySelector(`.product-card[data-id="${pId}"]`);
        if (cardEl) {
          cardEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
      }, 400);
    }
  } catch (_) {}
}
window.checkUrlHashProduct = checkUrlHashProduct;

// =====================================================================
// 18. KHỞI CHẠY TẤT CẢ KHI TẢI XONG DOM
// =====================================================================
function syncChatRetentionBar() {
  const bar = document.getElementById('aiChatRetentionBar');
  const txt = document.getElementById('aiChatRetentionText');
  if (!bar) return;
  bar.classList.remove('is-hidden');
  if (txt) {
    const isEn = typeof currentSiteLang !== 'undefined' && currentSiteLang === 'en';
    txt.textContent = isEn
      ? 'AI-generated advice is for reference only and may contain inaccuracies.'
      : 'Thông tin do AI tư vấn chỉ mang tính tham khảo và có thể có sai sót.';
  }
}
window.syncChatRetentionBar = syncChatRetentionBar;

// =====================================================================
// SEQUENTIAL STOREFRONT POPUP ADS & 24H DISMISS (010)
// =====================================================================
const ADS_DISMISS_STORAGE_KEY = 'minigt_ads_dismiss_until';
let activeStoreAdsQueue = [];
let activeStoreAdIndex = 0;

function renderCurrentStoreAd() {
  const overlay = document.getElementById('storeAdPopupOverlay');
  if (!overlay) return;
  const ad = activeStoreAdsQueue[activeStoreAdIndex];
  if (!ad) {
    overlay.classList.remove('is-visible');
    overlay.style.display = 'none';
    return;
  }
  const cardEl = overlay.querySelector('.store-ad-popup-card');
  const img = document.getElementById('storeAdPopupImg');
  const titleEl = document.getElementById('storeAdPopupTitle');
  const linkEl = document.getElementById('storeAdImageLink');
  const counterEl = document.getElementById('storeAdCounterBadge');
  const cbEl = document.getElementById('storeAdDismiss24h');
  const displayW = Math.max(320, Math.min(1080, parseInt(ad.display_width ?? ad.displayWidth, 10) || 640));
  const rawRatio = String(ad.aspect_ratio ?? ad.aspectRatio ?? 'auto').trim();
  const validRatios = ['16/9', '4/3', '1/1', '4/5', '9/16'];
  const ratioVal = validRatios.includes(rawRatio) ? rawRatio : 'auto';
  const fitVal = String(ad.image_fit ?? ad.imageFit ?? 'contain').trim().toLowerCase() === 'cover' ? 'cover' : 'contain';
  if (cardEl) {
    cardEl.style.maxWidth = `${displayW}px`;
  }
  if (linkEl) {
    if (ratioVal !== 'auto') {
      linkEl.style.aspectRatio = ratioVal;
      linkEl.classList.add('has-fixed-ratio');
    } else {
      linkEl.style.removeProperty('aspect-ratio');
      linkEl.classList.remove('has-fixed-ratio');
    }
  }
  if (img) {
    img.style.objectFit = fitVal;
    img.style.height = ratioVal !== 'auto' ? '100%' : 'auto';
    img.dataset.fallbackTried = '0';
    img.onload = () => { img.classList.remove('is-fallback'); };
    img.onerror = () => {
      if (img.dataset.fallbackTried === '1') return;
      img.dataset.fallbackTried = '1';
      img.classList.add('is-fallback');
      img.src = 'image/hero-banner.jpg';
    };
    const resolvedSrc = resolveStorefrontImageUrl(ad.image_url || ad.imageUrl || 'image/hero-banner.jpg');
    img.src = resolvedSrc;
  }
  const footerEl = overlay.querySelector('.store-ad-popup-footer');
  const cleanTitle = String(ad.title || '').trim();
  if (titleEl) {
    titleEl.textContent = cleanTitle;
    titleEl.classList.toggle('is-empty', !cleanTitle);
  }
  if (footerEl) {
    footerEl.classList.toggle('no-title', !cleanTitle);
  }
  if (linkEl) {
    const rawHref = String(ad.link_url || ad.linkUrl || '').trim() || '#catalog';
    linkEl.href = rawHref;
    linkEl.target = /^https?:\/\//i.test(rawHref) ? '_blank' : '_self';
    linkEl.rel = /^https?:\/\//i.test(rawHref) ? 'noopener noreferrer' : '';
  }
  if (counterEl) counterEl.textContent = `${activeStoreAdIndex + 1} / ${activeStoreAdsQueue.length}`;
  if (cbEl) cbEl.checked = false;
  overlay.style.display = 'flex';
  requestAnimationFrame(() => overlay.classList.add('is-visible'));
}

function closeCurrentStoreAd() {
  const overlay = document.getElementById('storeAdPopupOverlay');
  const cbEl = document.getElementById('storeAdDismiss24h');
  if (cbEl && cbEl.checked) {
    try { localStorage.setItem(ADS_DISMISS_STORAGE_KEY, String(Date.now() + 24 * 60 * 60 * 1000)); } catch (_) {}
    activeStoreAdsQueue = [];
    if (overlay) {
      overlay.classList.remove('is-visible');
      overlay.style.display = 'none';
    }
    return;
  }
  activeStoreAdIndex += 1;
  if (activeStoreAdIndex < activeStoreAdsQueue.length) {
    renderCurrentStoreAd();
  } else {
    if (overlay) {
      overlay.classList.remove('is-visible');
      overlay.style.display = 'none';
    }
  }
}
window.closeCurrentStoreAd = closeCurrentStoreAd;

document.addEventListener('keydown', (ev) => {
  if (ev.key === 'Escape') {
    const adOverlay = document.getElementById('storeAdPopupOverlay');
    if (adOverlay && adOverlay.style.display !== 'none') {
      closeCurrentStoreAd();
    }
  }
});

function handleStoreAdLinkClick(ev) {
  const ad = activeStoreAdsQueue[activeStoreAdIndex];
  const overlay = document.getElementById('storeAdPopupOverlay');
  if (overlay) overlay.style.display = 'none';
  const href = String(ad?.link_url || '').trim();
  if (!href || href.startsWith('#')) {
    if (ev && ev.preventDefault) ev.preventDefault();
    const targetId = (href || '#catalog').replace(/^#/, '');
    if (typeof scrollToSection === 'function') scrollToSection(ev, targetId);
  }
}
window.handleStoreAdLinkClick = handleStoreAdLinkClick;

async function initStoreSequentialAds() {
  try {
    const dismissUntil = Number(localStorage.getItem(ADS_DISMISS_STORAGE_KEY) || 0);
    if (dismissUntil > Date.now()) {
      const ov = document.getElementById('storeAdPopupOverlay');
      if (ov) ov.style.display = 'none';
      return;
    }
    const res = await api.get('/api/ads/active');
    const ads = (res && res.success && Array.isArray(res.data)) ? res.data : [];
    if (!ads.length) {
      const ov = document.getElementById('storeAdPopupOverlay');
      if (ov) ov.style.display = 'none';
      return;
    }
    activeStoreAdsQueue = ads;
    activeStoreAdIndex = 0;
    renderCurrentStoreAd();
  } catch (_) {}
}
window.initStoreSequentialAds = initStoreSequentialAds;

// =====================================================================
// SEASONAL THEME ENGINE, AMBIENT EFFECTS, BÉ BOT COSTUMES & MENU/LAYOUT CMS
// =====================================================================
const SEASONAL_OPTOUT_KEY = 'minigt_disable_seasonal_theme';
let lastStoreThemeConfig = { theme_key: 'default', enable_effects: false, theme_chatbot: true };
if (!window.__loyaltyBrowseStartedAt) window.__loyaltyBrowseStartedAt = Date.now();

function getSeasonalThemeOptOut() {
  if (typeof currentUser?.disable_seasonal_theme === 'boolean') {
    return currentUser.disable_seasonal_theme;
  }
  try {
    return localStorage.getItem(SEASONAL_OPTOUT_KEY) === '1';
  } catch (_) {
    return false;
  }
}

function syncSeasonalThemeSwitchUI() {
  const enabled = !getSeasonalThemeOptOut();
  const hToggle = document.getElementById('toggleSeasonalThemeHeader');
  if (hToggle) hToggle.checked = enabled;
  const pToggle = document.getElementById('toggleSeasonalThemeProfile');
  if (pToggle) pToggle.checked = enabled;
}

async function setSeasonalThemePreference(enabled) {
  const disable = !Boolean(enabled);
  try { localStorage.setItem(SEASONAL_OPTOUT_KEY, disable ? '1' : '0'); } catch (_) {}
  if (currentUser) {
    currentUser.disable_seasonal_theme = disable;
    try { localStorage.setItem('minigt_user', JSON.stringify(currentUser)); } catch (_) {}
  }
  syncSeasonalThemeSwitchUI();
  applySeasonalTheme(lastStoreThemeConfig);
  if (currentToken) {
    try {
      const res = await api.put('/api/auth/preferences', { disable_seasonal_theme: disable });
      if (res && res.success && res.data && currentUser) {
        currentUser.disable_seasonal_theme = Boolean(res.data.disable_seasonal_theme);
        try { localStorage.setItem('minigt_user', JSON.stringify(currentUser)); } catch (_) {}
      }
    } catch (_) {}
  }
  if (typeof showToast === 'function') {
    showToast(disable ? 'Đã tắt hiển thị chủ đề lễ hội cho tài khoản này' : 'Đã bật lại hiển thị chủ đề lễ hội', 'info');
  }
}
window.setSeasonalThemePreference = setSeasonalThemePreference;

const ROBOT_COSTUMES = {
  christmas: {
    launcher: '<defs><linearGradient id="xmHat" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#ef4444"/><stop offset="100%" stop-color="#b91c1c"/></linearGradient></defs><path d="M18 17C20 4 33 0 50 8L45 17Z" fill="url(#xmHat)" stroke="#ffffff" stroke-width="1.6"/><rect x="14" y="14" width="40" height="5.5" rx="2.8" fill="#ffffff" stroke="#bae6fd" stroke-width="0.9"/><circle cx="51" cy="8.5" r="4" fill="#ffffff" stroke="#bae6fd" stroke-width="1.1"/><path d="M21 44C23 53 49 53 51 44C47 55 25 55 21 44Z" fill="#ffffff"/><rect x="23" y="48" width="26" height="5" rx="2.5" fill="#dc2626"/><rect x="36" y="48" width="7" height="10" rx="2" fill="#22c55e" stroke="#facc15" stroke-width="0.8"/>',
    header: '<path d="M18 17C20 4 33 0 50 8L45 17Z" fill="#dc2626" stroke="#ffffff" stroke-width="1.5"/><rect x="14" y="14" width="40" height="5" rx="2.5" fill="#ffffff"/><circle cx="51" cy="8.5" r="3.8" fill="#e0f2fe"/><path d="M22 45C24 52 48 52 50 45C46 54 26 54 22 45Z" fill="#ffffff"/>'
  },
  tet: {
    launcher: '<rect x="17" y="7" width="38" height="10" rx="5" fill="#b91c1c" stroke="#facc15" stroke-width="1.8"/><circle cx="36" cy="12" r="2.8" fill="#fde047"/><circle cx="56" cy="18" r="3.2" fill="#fde047"/><circle cx="60" cy="22" r="2.2" fill="#facc15"/><rect x="22" y="48" width="28" height="12" rx="3.5" fill="#dc2626" stroke="#facc15" stroke-width="1.5"/><circle cx="36" cy="54" r="3" fill="#fde047"/><rect x="52" y="42" width="11" height="16" rx="2" fill="#b91c1c" stroke="#fde047" stroke-width="1.3"/><line x1="52" y1="48" x2="63" y2="48" stroke="#fde047" stroke-width="1.2"/>',
    header: '<rect x="17" y="7" width="38" height="10" rx="5" fill="#b91c1c" stroke="#facc15" stroke-width="1.8"/><circle cx="36" cy="12" r="2.8" fill="#fde047"/><circle cx="56" cy="18" r="3" fill="#fde047"/><rect x="23" y="49" width="26" height="10" rx="3" fill="#dc2626" stroke="#facc15" stroke-width="1.3"/>'
  },
  f1_racing: {
    launcher: '<path d="M12 24C12 11 60 11 60 24H12Z" fill="#e10600" stroke="#ffffff" stroke-width="1.6"/><rect x="16" y="17" width="40" height="5" rx="2.5" fill="#0f172a"/><path d="M20 19.5H52" stroke="#38bdf8" stroke-width="2" stroke-dasharray="6 4"/>',
    header: '<path d="M12 24C12 11 60 11 60 24H12Z" fill="#e10600" stroke="#ffffff" stroke-width="1.6"/><rect x="16" y="17" width="40" height="5" rx="2.5" fill="#0f172a"/>'
  },
  halloween: {
    launcher: '<path d="M10 18H62L52 14L36 1L20 14Z" fill="#3b0764" stroke="#f97316" stroke-width="1.6"/><rect x="22" y="14" width="28" height="3" fill="#f97316"/><circle cx="28" cy="33" r="3.2" fill="#f97316"/><circle cx="44" cy="33" r="3.2" fill="#f97316"/>',
    header: '<path d="M10 18H62L52 14L36 1L20 14Z" fill="#3b0764" stroke="#f97316" stroke-width="1.6"/><circle cx="28" cy="33" r="2.8" fill="#f97316"/><circle cx="44" cy="33" r="2.8" fill="#f97316"/>'
  },
  black_friday: {
    launcher: '<rect x="18" y="27" width="16" height="10" rx="3" fill="#09090b" stroke="#facc15" stroke-width="1.8"/><rect x="38" y="27" width="16" height="10" rx="3" fill="#09090b" stroke="#facc15" stroke-width="1.8"/><line x1="21" y1="30" x2="26" y2="35" stroke="#fde047" stroke-width="1.2"/><line x1="41" y1="30" x2="46" y2="35" stroke="#fde047" stroke-width="1.2"/><line x1="34" y1="32" x2="38" y2="32" stroke="#facc15" stroke-width="1.8"/><rect x="44" y="48" width="20" height="11" rx="2.5" fill="#facc15" stroke="#09090b" stroke-width="1.2"/><text x="54" y="56" text-anchor="middle" font-size="6.5" font-weight="900" fill="#09090b">VIP</text>',
    header: '<rect x="18" y="27" width="16" height="10" rx="3" fill="#09090b" stroke="#facc15" stroke-width="1.8"/><rect x="38" y="27" width="16" height="10" rx="3" fill="#09090b" stroke="#facc15" stroke-width="1.8"/>'
  }
};

let seasonalCanvasRaf = null;
let seasonalCanvasResizeHandler = null;
let seasonalCanvasBurstParticles = [];
let seasonalFireworkRockets = [];
const MAX_SEASONAL_BURST_PARTICLES = 420;
let seasonalPointerPos = { x: -9999, y: -9999, vx: 0, vy: 0, active: false };

function stopSeasonalCanvasEngine() {
  window._resumeSeasonalCanvasTick = null;
  if (seasonalCanvasRaf) {
    cancelAnimationFrame(seasonalCanvasRaf);
    seasonalCanvasRaf = null;
  }
  if (seasonalCanvasResizeHandler) {
    window.removeEventListener('resize', seasonalCanvasResizeHandler);
    seasonalCanvasResizeHandler = null;
  }
  seasonalCanvasBurstParticles = [];
  seasonalFireworkRockets = [];
  const layer = document.getElementById('seasonalEffectsLayer');
  if (layer) {
    layer.classList.remove('is-active');
    layer.innerHTML = '';
  }
}

function clearAllSeasonalDecorations() {
  document.querySelectorAll(
    '.seasonal-scene-ornament, .seasonal-header-cap, .seasonal-header-lights, .seasonal-hero-snowcap, .seasonal-bottom-dock, .seasonal-santa-sleigh, .tet-corner-ornament, .seasonal-f1-lights'
  ).forEach(el => el.remove());
}

document.addEventListener('pointermove', (ev) => {
  if (seasonalPointerPos.active) {
    seasonalPointerPos.vx = Math.max(-18, Math.min(18, ev.clientX - seasonalPointerPos.x));
    seasonalPointerPos.vy = Math.max(-18, Math.min(18, ev.clientY - seasonalPointerPos.y));
  }
  seasonalPointerPos.x = ev.clientX;
  seasonalPointerPos.y = ev.clientY;
  seasonalPointerPos.active = true;
}, { passive: true });

function pushSeasonalBurstParticle(pt) {
  if (seasonalCanvasBurstParticles.length >= MAX_SEASONAL_BURST_PARTICLES) {
    seasonalCanvasBurstParticles.shift();
  }
  seasonalCanvasBurstParticles.push(pt);
}

function spawnTetChrysanthemumBurst(bx, by, palette) {
  const outerCount = 28;
  const innerCount = 14;
  for (let i = 0; i < outerCount; i++) {
    const angle = (Math.PI * 2 * i) / outerCount + (Math.random() - 0.5) * 0.14;
    const speed = 2.6 + Math.random() * 3.8;
    pushSeasonalBurstParticle({
      x: bx,
      y: by,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      size: 2.3 + Math.random() * 2.1,
      color: palette[i % palette.length],
      life: 1,
      decay: 0.014 + Math.random() * 0.01,
      drag: 0.965,
      gravity: 0.06,
      twinkle: true
    });
  }
  for (let k = 0; k < innerCount; k++) {
    const angle = (Math.PI * 2 * k) / innerCount + Math.random() * 0.25;
    const speed = 1.1 + Math.random() * 1.9;
    pushSeasonalBurstParticle({
      x: bx,
      y: by,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      size: 1.9 + Math.random() * 1.6,
      color: k % 2 === 0 ? '#fef08a' : palette[(k + 1) % palette.length],
      life: 1,
      decay: 0.018 + Math.random() * 0.012,
      drag: 0.96,
      gravity: 0.05,
      twinkle: true
    });
  }
}

function launchTetRocket(mx, my, w, h) {
  const palettes = [
    ['#ef4444', '#facc15', '#fb923c', '#fef08a'],
    ['#fda4af', '#fde047', '#f43f5e', '#f97316'],
    ['#34d399', '#facc15', '#c084fc', '#fb7185'],
    ['#facc15', '#dc2626', '#fb7185', '#38bdf8']
  ];
  const g = 0.14;
  const targetY = h * (0.14 + Math.random() * 0.26);
  const dy = Math.max(160, my - targetY);
  const vy = -Math.sqrt(2 * g * dy);
  const flightFrames = Math.max(18, Math.abs(vy) / g);
  const targetX = w * (0.18 + Math.random() * 0.6);
  const vx = (targetX - mx) / flightFrames;
  seasonalFireworkRockets.push({
    x: mx,
    y: my,
    vx,
    vy,
    gravity: g,
    targetY,
    palette: palettes[Math.floor(Math.random() * palettes.length)],
    trail: []
  });
}

function fireTetFireworkSalvo(btnEl, ev) {
  if (ev && ev.stopPropagation) ev.stopPropagation();
  if (getSeasonalThemeOptOut()) return;

  renderSeasonalParticles('tet', Boolean(lastStoreThemeConfig.enable_effects), true);

  if (btnEl) {
    btnEl.classList.remove('is-firing');
    void btnEl.offsetWidth;
    btnEl.classList.add('is-firing');
  }

  const rect = btnEl
    ? btnEl.getBoundingClientRect()
    : { left: window.innerWidth - 96, top: window.innerHeight - 96, width: 84, height: 84 };
  const mx = rect.left + rect.width * 0.22;
  const my = rect.top + rect.height * 0.2;
  const w = window.innerWidth;
  const h = window.innerHeight;

  const salvoCount = 1 + Math.floor(Math.random() * 3);
  for (let i = 0; i < salvoCount; i++) {
    launchTetRocket(mx, my, w, h);
  }

  for (let s = 0; s < 12; s++) {
    const spread = -Math.PI * 0.72 + (Math.random() - 0.5) * 0.85;
    const spd = 2.4 + Math.random() * 3.8;
    pushSeasonalBurstParticle({
      x: mx,
      y: my,
      vx: Math.cos(spread) * spd,
      vy: Math.sin(spread) * spd,
      size: 2.0 + Math.random() * 2.0,
      color: s % 2 === 0 ? '#fef08a' : '#fb923c',
      life: 1,
      decay: 0.045 + Math.random() * 0.025,
      drag: 0.94,
      gravity: 0.08,
      twinkle: false
    });
  }
}
window.fireTetFireworkSalvo = fireTetFireworkSalvo;

function triggerSeasonalBurst(themeKey, el, ev) {
  if (ev && ev.stopPropagation) ev.stopPropagation();
  if (!getSeasonalThemeOptOut() && themeKey && themeKey !== 'default') {
    renderSeasonalParticles(themeKey, Boolean(lastStoreThemeConfig.enable_effects), true);
  }
  if (el) {
    el.classList.remove('is-bursting');
    void el.offsetWidth;
    el.classList.add('is-bursting');
  }
  const rect = el ? el.getBoundingClientRect() : { left: window.innerWidth * 0.85, top: window.innerHeight * 0.7, width: 40, height: 40 };
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;

  if (themeKey === 'halloween' && el) {
    const curGlow = el.dataset.glow === 'purple' ? 'amber' : 'purple';
    el.dataset.glow = curGlow;
    el.style.filter = curGlow === 'purple'
      ? 'drop-shadow(0 0 18px rgba(168, 85, 247, 0.95))'
      : 'drop-shadow(0 0 18px rgba(249, 115, 22, 0.95))';
  }

  const colors = themeKey === 'christmas'
    ? ['#ffffff', '#bae6fd', '#38bdf8', '#fde047', '#ef4444']
    : (themeKey === 'tet' ? ['#fde047', '#facc15', '#ef4444', '#fda4af'] : ['#facc15', '#f97316', '#a855f7']);

  const burstCount = themeKey === 'christmas' ? 32 : 26;
  for (let i = 0; i < burstCount; i++) {
    const angle = (Math.PI * 2 * i) / burstCount + Math.random() * 0.3;
    const speed = 2.2 + Math.random() * 4.8;
    pushSeasonalBurstParticle({
      x: cx,
      y: cy,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 2.0,
      size: 2.5 + Math.random() * 3.5,
      color: colors[i % colors.length],
      life: 1,
      decay: 0.017 + Math.random() * 0.014,
      drag: 0.985,
      gravity: 0.085,
      twinkle: themeKey === 'christmas' && i % 3 === 0
    });
  }

  if (themeKey === 'tet' && typeof showToast === 'function') {
    const wishes = ['Chúc Mừng Năm Mới — Vạn Sự Như Ý!', 'An Khang Thịnh Vượng — Săn Nhiều Xe Hiếm!', 'Phát Tài Phát Lộc — Mã Đáo Thành Công!'];
    showToast(wishes[Math.floor(Math.random() * wishes.length)], 'info', 2600);
  }
}
window.triggerSeasonalBurst = triggerSeasonalBurst;

function renderSeasonalParticles(themeKey, enableEffects, forceBurstOnly = false) {
  if (!themeKey || themeKey === 'default') {
    stopSeasonalCanvasEngine();
    return;
  }
  if (forceBurstOnly && seasonalCanvasRaf && document.getElementById('seasonalInteractiveCanvas')) {
    return;
  }
  if (!enableEffects && !forceBurstOnly) {
    stopSeasonalCanvasEngine();
    return;
  }

  stopSeasonalCanvasEngine();
  const layer = document.getElementById('seasonalEffectsLayer');
  if (!layer) return;

  const canvas = document.createElement('canvas');
  canvas.id = 'seasonalInteractiveCanvas';
  canvas.className = 'seasonal-interactive-canvas';
  canvas.setAttribute('aria-hidden', 'true');
  layer.appendChild(canvas);
  layer.classList.add('is-active');

  const ctx = canvas.getContext('2d', { alpha: true, desynchronized: false });
  if (!ctx) return;

  let w = 0;
  let h = 0;
  let currentDpr = 1;
  let resizeTimer = null;
  const resize = () => {
    const nextW = Math.max(1, Math.round(window.innerWidth));
    const nextH = Math.max(1, Math.round(window.innerHeight));
    // Giới hạn DPR tối đa 1.25 để giảm ~60% khối lượng pixel vẽ lại mỗi khung hình trên màn hình HiDPI
    const nextDpr = Math.min(window.devicePixelRatio || 1, 1.25);
    const targetPxW = Math.round(nextW * nextDpr);
    const targetPxH = Math.round(nextH * nextDpr);

    // Tránh reset buffer canvas khi chiều cao chỉ lệch nhỏ (< 4px) do thanh cuộn / giao diện động
    const widthOrDprChanged = nextW !== w || nextDpr !== currentDpr;
    const heightSignificantlyChanged = Math.abs(nextH - h) >= 4;
    if (
      w === 0 ||
      widthOrDprChanged ||
      heightSignificantlyChanged ||
      canvas.width !== targetPxW
    ) {
      w = nextW;
      h = nextH;
      currentDpr = nextDpr;
      canvas.width = targetPxW;
      canvas.height = targetPxH;
      canvas.style.width = '100%';
      canvas.style.height = '100%';
    }
  };
  resize();
  seasonalCanvasResizeHandler = () => {
    if (resizeTimer) clearTimeout(resizeTimer);
    resizeTimer = setTimeout(resize, 150);
  };
  window.addEventListener('resize', seasonalCanvasResizeHandler, { passive: true });

  const isMob = w <= 768;
  const count = !enableEffects
    ? 0
    : (themeKey === 'christmas' ? (isMob ? 22 : 48) : (isMob ? 18 : 36));
  const particles = Array.from({ length: count }, (_, idx) => ({
    x: Math.random() * w,
    y: Math.random() * h,
    z: 0.45 + Math.random() * 0.9,
    r: (idx % 3 === 0 ? 5.8 : (idx % 2 === 0 ? 3.8 : 2.3)) * (0.72 + Math.random() * 0.5),
    vx: (Math.random() - 0.5) * 0.85,
    vy: 0.75 + Math.random() * 1.45,
    rot: Math.random() * Math.PI * 2,
    vrot: (Math.random() - 0.5) * 0.032,
    kind: idx % 3
  }));

  const drawSnowflake = (p) => {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rot);
    if (p.kind === 0) {
      ctx.strokeStyle = 'rgba(186, 230, 253, 0.95)';
      ctx.lineWidth = 1.4;
      const arm = p.r * 1.45;
      for (let a = 0; a < 3; a++) {
        ctx.rotate(Math.PI / 3);
        ctx.beginPath();
        ctx.moveTo(-arm, 0);
        ctx.lineTo(arm, 0);
        ctx.stroke();
      }
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(0, 0, 1.5, 0, Math.PI * 2);
      ctx.fill();
    } else if (p.kind === 2) {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.95)';
      ctx.strokeStyle = 'rgba(125, 211, 252, 0.9)';
      ctx.lineWidth = 0.8;
      const s = p.r * 1.3;
      ctx.beginPath();
      ctx.moveTo(0, -s);
      ctx.lineTo(s * 0.28, -s * 0.28);
      ctx.lineTo(s, 0);
      ctx.lineTo(s * 0.28, s * 0.28);
      ctx.lineTo(0, s);
      ctx.lineTo(-s * 0.28, s * 0.28);
      ctx.lineTo(-s, 0);
      ctx.lineTo(-s * 0.28, -s * 0.28);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.fillStyle = 'rgba(186, 230, 253, 0.55)';
      ctx.beginPath();
      ctx.arc(0, 0, p.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(-p.r * 0.15, -p.r * 0.15, p.r * 0.68, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  };

  const drawPetal = (p) => {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rot);
    ctx.scale(1, 0.65 + 0.35 * Math.sin(p.rot * 2));
    if (p.kind === 2) {
      ctx.fillStyle = 'rgba(250, 204, 21, 0.85)';
      ctx.beginPath();
      ctx.arc(0, 0, p.r * 0.6, 0, Math.PI * 2);
      ctx.fill();
    } else {
      const fillCol = p.kind === 0 ? '#facc15' : '#fda4af';
      ctx.fillStyle = fillCol;
      for (let k = 0; k < 5; k++) {
        ctx.rotate((Math.PI * 2) / 5);
        ctx.beginPath();
        ctx.ellipse(p.r * 0.6, 0, p.r * 0.55, p.r * 0.34, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#dc2626';
      ctx.beginPath();
      ctx.arc(0, 0, p.r * 0.25, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  };

  let frameCounter = 0;
  let lastFrameTs = 0;
  const FRAME_MIN_MS = isMob ? 34 : 30; // ~30-33fps mượt nhẹ, tránh GPU compositor flush trên Windows Chrome

  const tick = (nowTs) => {
    if (document.hidden) {
      seasonalCanvasRaf = null;
      return;
    }
    if (nowTs && lastFrameTs && (nowTs - lastFrameTs) < FRAME_MIN_MS) {
      seasonalCanvasRaf = requestAnimationFrame(tick);
      return;
    }
    const dtScale = (nowTs && lastFrameTs) ? Math.min(2.2, (nowTs - lastFrameTs) / 16.67) : 1;
    lastFrameTs = nowTs || performance.now();

    // Xóa toàn bộ pixel vật lý của canvas để chống lưu ảnh rìa DPR mà không gọi resize() mỗi frame
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(currentDpr, 0, 0, currentDpr, 0, 0);
    frameCounter += 1;

    if (themeKey === 'tet' && enableEffects && frameCounter % 150 === 0 && !isMob && seasonalFireworkRockets.length < 2) {
      launchTetRocket(w * (0.25 + Math.random() * 0.5), h - 18, w, h);
    }

    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      if (seasonalPointerPos.active) {
        const dx = p.x - seasonalPointerPos.x;
        const dy = p.y - seasonalPointerPos.y;
        const distSq = dx * dx + dy * dy;
        if (distSq < 19000 && distSq > 4) {
          const dist = Math.sqrt(distSq);
          const force = (1 - dist / 138) * 0.55;
          p.vx += (dx / dist) * force + seasonalPointerPos.vx * 0.03;
          p.vy += (dy / dist) * force * 0.4;
        }
      }

      p.vx *= 0.985;
      p.x += (p.vx + Math.sin(frameCounter * 0.02 + i) * 0.25) * dtScale;
      p.y += p.vy * p.z * dtScale;
      p.rot += p.vrot * dtScale;

      if (p.y > h + 20) {
        p.y = -18;
        p.x = Math.random() * w;
        p.vy = 0.75 + Math.random() * 1.45;
      }
      if (p.x > w + 20) p.x = -16;
      if (p.x < -20) p.x = w + 16;

      if (themeKey === 'christmas') {
        drawSnowflake(p);
      } else if (themeKey === 'tet') {
        drawPetal(p);
      } else if (themeKey === 'f1_racing') {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.fillStyle = p.kind === 0 ? 'rgba(225, 6, 0, 0.78)' : 'rgba(251, 146, 60, 0.8)';
        ctx.fillRect(-p.r * 2.2, 0, p.r * 3.4, 2.2);
        ctx.restore();
      } else if (themeKey === 'halloween') {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.fillStyle = p.kind === 0 ? 'rgba(249, 115, 22, 0.7)' : 'rgba(147, 51, 234, 0.65)';
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(-p.r * 1.4, -p.r, -p.r * 2, 0);
        ctx.quadraticCurveTo(-p.r, p.r * 0.5, 0, p.r * 0.7);
        ctx.quadraticCurveTo(p.r, p.r * 0.5, p.r * 2, 0);
        ctx.quadraticCurveTo(p.r * 1.4, -p.r, 0, 0);
        ctx.fill();
        ctx.restore();
      } else if (themeKey === 'black_friday') {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.scale(1, Math.cos(p.rot * 2));
        ctx.fillStyle = p.kind === 0 ? '#fde047' : '#eab308';
        ctx.fillRect(-p.r, -p.r * 0.6, p.r * 2, p.r * 1.2);
        ctx.restore();
      }
    }

    for (let rIdx = seasonalFireworkRockets.length - 1; rIdx >= 0; rIdx--) {
      const r = seasonalFireworkRockets[rIdx];
      r.trail.push({ x: r.x, y: r.y });
      if (r.trail.length > 9) r.trail.shift();

      r.x += r.vx;
      r.y += r.vy;
      r.vy += r.gravity;

      for (let t = 0; t < r.trail.length; t++) {
        const pt = r.trail[t];
        const ratio = (t + 1) / r.trail.length;
        ctx.save();
        ctx.globalAlpha = ratio * 0.85;
        ctx.fillStyle = t % 2 === 0 ? '#fef08a' : '#f97316';
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, 1.4 + ratio * 2.1, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      ctx.save();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(r.x, r.y, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      if (r.vy >= -0.9 || r.y <= r.targetY) {
        seasonalFireworkRockets.splice(rIdx, 1);
        spawnTetChrysanthemumBurst(r.x, r.y, r.palette);
      }
    }

    for (let j = seasonalCanvasBurstParticles.length - 1; j >= 0; j--) {
      const b = seasonalCanvasBurstParticles[j];
      const drag = b.drag || 1;
      b.vx *= drag;
      b.vy *= drag;
      b.x += b.vx;
      b.y += b.vy;
      b.vy += b.gravity !== undefined ? b.gravity : 0.09;
      b.life -= b.decay;
      if (b.life <= 0) {
        seasonalCanvasBurstParticles.splice(j, 1);
        continue;
      }
      const twinkleAlpha = b.twinkle ? (0.65 + 0.35 * Math.sin((frameCounter + j) * 0.45)) : 1;
      ctx.globalAlpha = Math.max(0, b.life * twinkleAlpha);
      ctx.fillStyle = b.color;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    seasonalPointerPos.vx *= 0.85;
    seasonalPointerPos.vy *= 0.85;
    seasonalCanvasRaf = requestAnimationFrame(tick);
  };

  window._resumeSeasonalCanvasTick = () => {
    if (!seasonalCanvasRaf && document.getElementById('seasonalInteractiveCanvas') && !document.hidden) {
      lastFrameTs = 0;
      seasonalCanvasRaf = requestAnimationFrame(tick);
    }
  };

  seasonalCanvasRaf = requestAnimationFrame(tick);
}

function renderSeasonalDecorations(themeKey) {
  clearAllSeasonalDecorations();
  if (!themeKey || themeKey === 'default') return;

  const header = document.querySelector('.site-header');
  const hero = document.querySelector('.hero-slider-wrap');

  if (themeKey === 'christmas') {
    if (header) {
      const cap = document.createElement('div');
      cap.className = 'seasonal-header-cap';
      cap.setAttribute('aria-hidden', 'true');
      header.appendChild(cap);

      const lights = document.createElement('div');
      lights.className = 'seasonal-header-lights';
      const bulbColors = ['is-red', 'is-gold', 'is-green', 'is-ice'];
      const bulbTotal = window.innerWidth <= 768 ? 12 : 22;
      lights.innerHTML = Array.from({ length: bulbTotal }, (_, idx) => `<span class="seasonal-header-bulb ${bulbColors[idx % bulbColors.length]}"></span>`).join('');
      header.appendChild(lights);
    }
  } else if (themeKey === 'tet') {
    const ann = document.querySelector('.announcement-ticker');
    if (ann) {
      const orn = document.createElement('span');
      orn.className = 'tet-corner-ornament';
      orn.innerHTML = '<svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="7" r="3.2" fill="#fde047"/><circle cx="17" cy="11" r="3.2" fill="#fde047"/><circle cx="15" cy="16.5" r="3.2" fill="#fde047"/><circle cx="9" cy="16.5" r="3.2" fill="#fde047"/><circle cx="7" cy="11" r="3.2" fill="#fde047"/><circle cx="12" cy="12" r="2" fill="#dc2626"/></svg><svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="3" fill="#15803d" stroke="#fde047" stroke-width="1.5"/><path d="M12 3v18M3 12h18" stroke="#fde047" stroke-width="1.4"/></svg>';
      ann.appendChild(orn);
    }
    const lanternSvg = '<div class="seasonal-lantern-swing"><svg width="46" height="78" viewBox="0 0 46 80" aria-hidden="true"><defs><radialGradient id="lanG" cx="40%" cy="35%" r="65%"><stop offset="0%" stop-color="#f87171"/><stop offset="100%" stop-color="#b91c1c"/></radialGradient></defs><line x1="23" y1="0" x2="23" y2="12" stroke="#f59e0b" stroke-width="2"/><rect x="15" y="12" width="16" height="5" rx="2" fill="#f59e0b"/><ellipse cx="23" cy="36" rx="16" ry="20" fill="url(#lanG)" stroke="#facc15" stroke-width="1.7"/><ellipse cx="23" cy="36" rx="8" ry="20" fill="none" stroke="#fde047" stroke-width="1.1"/><rect x="15" y="55" width="16" height="5" rx="2" fill="#f59e0b"/><line x1="23" y1="60" x2="23" y2="76" stroke="#facc15" stroke-width="2"/><line x1="18" y1="60" x2="17" y2="73" stroke="#dc2626" stroke-width="1.6"/><line x1="28" y1="60" x2="29" y2="73" stroke="#dc2626" stroke-width="1.6"/></svg></div>';
    if (header) {
      ['left:10px;', 'right:10px;'].forEach(pos => {
        const lEl = document.createElement('div');
        lEl.className = 'seasonal-scene-ornament is-desktop-only is-interactive';
        lEl.style.cssText = `${pos} top:100%; filter:drop-shadow(0 6px 12px rgba(153,27,27,0.35));`;
        lEl.innerHTML = lanternSvg;
        header.appendChild(lEl);
      });
    }
    const tetComboSvg = '<svg width="96" height="82" viewBox="0 0 100 84" aria-hidden="true"><defs><linearGradient id="bcG" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#22c55e"/><stop offset="100%" stop-color="#15803d"/></linearGradient></defs><rect x="8" y="34" width="38" height="38" rx="5" fill="url(#bcG)" stroke="#fde047" stroke-width="2"/><path d="M27 34v38M8 53h38" stroke="#fef08a" stroke-width="2"/><rect x="52" y="28" width="24" height="38" rx="4" fill="#dc2626" stroke="#facc15" stroke-width="1.8"/><circle cx="64" cy="43" r="6" fill="#facc15"/><circle cx="80" cy="24" r="10" fill="#fde047" opacity="0.95"/><circle cx="80" cy="24" r="3" fill="#dc2626"/><circle cx="68" cy="18" r="7" fill="#fda4af"/><circle cx="68" cy="18" r="2.2" fill="#facc15"/></svg>';
    if (hero) {
      const el = document.createElement('div');
      el.className = 'seasonal-scene-ornament is-desktop-only is-interactive';
      el.title = 'Bấm vào bao lì xì nhận lời chúc Tết!';
      el.style.cssText = 'right:16px; bottom:14px; filter:drop-shadow(0 8px 16px rgba(127,29,29,0.4));';
      el.innerHTML = tetComboSvg;
      el.onclick = (e) => triggerSeasonalBurst('tet', el, e);
      hero.appendChild(el);
    }

    const dock = document.createElement('div');
    dock.className = 'seasonal-bottom-dock is-tet-dock';
    const wrap = document.createElement('div');
    wrap.className = 'seasonal-tet-cannon-wrap';
    wrap.innerHTML = '<span class="tet-cannon-hint">Bấm bắn pháo hoa!</span>';

    const cannonBtn = document.createElement('button');
    cannonBtn.type = 'button';
    cannonBtn.className = 'tet-cannon-btn';
    cannonBtn.title = 'Bấm liên tiếp để bắn pháo hoa Tết!';
    cannonBtn.setAttribute('aria-label', 'Súng bắn pháo hoa Tết Nguyên Đán');
    cannonBtn.style.cssText = 'background:transparent;border:none;padding:0;margin:0;cursor:pointer;';
    cannonBtn.innerHTML = '<svg width="112" height="104" viewBox="0 0 116 108" aria-hidden="true"><defs><linearGradient id="tetBarrel" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#ef4444"/><stop offset="55%" stop-color="#b91c1c"/><stop offset="100%" stop-color="#7f1d1d"/></linearGradient><linearGradient id="tetGoldRim" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#fef08a"/><stop offset="50%" stop-color="#f59e0b"/><stop offset="100%" stop-color="#b45309"/></linearGradient></defs><path d="M52 98 L68 62 L92 66 L96 98 Z" fill="#991b1b" stroke="#facc15" stroke-width="2"/><rect x="44" y="94" width="60" height="10" rx="4" fill="url(#tetGoldRim)" stroke="#7f1d1d" stroke-width="1.4"/><g transform="rotate(-40 62 60)"><rect x="20" y="42" width="76" height="30" rx="8" fill="url(#tetBarrel)" stroke="#facc15" stroke-width="2"/><rect x="16" y="39" width="12" height="36" rx="4" fill="url(#tetGoldRim)" stroke="#7f1d1d" stroke-width="1.2"/><rect x="84" y="43" width="12" height="28" rx="4" fill="url(#tetGoldRim)"/><rect x="44" y="42" width="22" height="30" fill="none" stroke="#fde047" stroke-width="1.3"/><circle cx="55" cy="57" r="3.2" fill="#dc2626" stroke="#fde047" stroke-width="1"/><circle cx="55" cy="51" r="2.6" fill="#fde047"/><circle cx="61" cy="55" r="2.6" fill="#fde047"/><circle cx="59" cy="62" r="2.6" fill="#fde047"/><circle cx="51" cy="62" r="2.6" fill="#fde047"/><circle cx="49" cy="55" r="2.6" fill="#fde047"/></g><path d="M88 76 Q102 68 106 58" stroke="#facc15" stroke-width="2.4" fill="none" stroke-linecap="round"/><g class="tet-fuse-spark"><polygon points="106,48 109,55 116,56 110,60 112,67 106,63 100,67 102,60 96,56 103,55" fill="#fef08a"/><circle cx="106" cy="58" r="3" fill="#f97316"/></g><polygon class="tet-muzzle-flash" points="22,6 28,22 44,18 32,29 42,42 26,35 16,46 18,31 4,25 18,22" fill="#fef08a" stroke="#f97316" stroke-width="1.5"/></svg>';
    cannonBtn.onclick = (ev) => fireTetFireworkSalvo(cannonBtn, ev);

    wrap.appendChild(cannonBtn);
    dock.appendChild(wrap);
    document.body.appendChild(dock);
  } else if (themeKey === 'f1_racing' && hero) {
    const lights = document.createElement('div');
    lights.className = 'seasonal-scene-ornament is-desktop-only seasonal-f1-lights';
    lights.style.cssText = 'left:18px; top:14px;';
    lights.innerHTML = '<span class="seasonal-f1-dot"></span><span class="seasonal-f1-dot"></span><span class="seasonal-f1-dot"></span><span class="seasonal-f1-dot"></span><span class="seasonal-f1-dot"></span>';
    hero.appendChild(lights);

    const el = document.createElement('div');
    el.className = 'seasonal-scene-ornament is-desktop-only';
    el.style.cssText = 'right:18px; bottom:14px; filter:drop-shadow(0 6px 12px rgba(225,6,0,0.4));';
    el.innerHTML = '<svg width="68" height="68" viewBox="0 0 72 72" aria-hidden="true"><path d="M22 14h28v16c0 10-7 17-14 17s-14-7-14-17V14Z" fill="#facc15" stroke="#0f172a" stroke-width="2"/><path d="M22 18h-8c0 9 3 14 8 14M50 18h8c0 9-3 14-8 14" fill="none" stroke="#e10600" stroke-width="2.5"/><rect x="33" y="47" width="6" height="10" fill="#0f172a"/><rect x="24" y="57" width="24" height="6" rx="2" fill="#e10600"/></svg>';
    hero.appendChild(el);
  } else if (themeKey === 'halloween' && hero) {
    const el = document.createElement('div');
    el.className = 'seasonal-scene-ornament is-desktop-only is-interactive seasonal-bat-float';
    el.title = 'Bấm vào bí ngô đổi ánh sáng ma mị!';
    el.style.cssText = 'right:18px; bottom:14px; filter:drop-shadow(0 0 14px rgba(249,115,22,0.75));';
    el.innerHTML = '<svg width="66" height="66" viewBox="0 0 64 64" aria-hidden="true"><path d="M30 14c1-5 4-7 6-7v7Z" fill="#15803d"/><ellipse cx="32" cy="38" rx="22" ry="18" fill="#ea580c" stroke="#431407" stroke-width="2"/><ellipse cx="32" cy="38" rx="11" ry="18" fill="#f97316"/><polygon points="22,32 27,36 20,37" fill="#fef08a"/><polygon points="42,32 37,36 44,37" fill="#fef08a"/><path d="M21 44c4 4 18 4 22 0" stroke="#fef08a" stroke-width="3" fill="none" stroke-linecap="round"/></svg>';
    el.onclick = (e) => triggerSeasonalBurst('halloween', el, e);
    hero.appendChild(el);
  } else if (themeKey === 'black_friday' && hero) {
    const el = document.createElement('div');
    el.className = 'seasonal-scene-ornament is-desktop-only';
    el.style.cssText = 'right:18px; bottom:14px; filter:drop-shadow(0 6px 14px rgba(234,179,8,0.5));';
    el.innerHTML = '<div style="background:linear-gradient(135deg,#09090b 0%,#27272a 100%);border:2px solid #facc15;color:#fef08a;padding:7px 14px;border-radius:8px;font-weight:900;font-size:12px;letter-spacing:0.08em;">FLASH SALE VIP</div>';
    hero.appendChild(el);
  }
}

document.addEventListener('visibilitychange', () => {
  const layer = document.getElementById('seasonalEffectsLayer');
  const paused = Boolean(document.hidden);
  if (layer) layer.classList.toggle('seasonal-paused', paused);
  document.body.classList.toggle('seasonal-paused', paused);
  if (!paused && typeof window._resumeSeasonalCanvasTick === 'function') {
    window._resumeSeasonalCanvasTick();
  }
});

let lastAppliedSeasonalStateKey = '';

function applySeasonalTheme(cfg = {}) {
  lastStoreThemeConfig = Object.assign({ theme_key: 'default', enable_effects: false, theme_chatbot: true }, cfg || {});
  syncSeasonalThemeSwitchUI();

  const optedOut = getSeasonalThemeOptOut();
  const themeKey = optedOut ? 'default' : String(lastStoreThemeConfig.theme_key || 'default').toLowerCase();
  const enableEffects = !optedOut && Boolean(lastStoreThemeConfig.enable_effects) && themeKey !== 'default';
  const themeChatbot = !optedOut && lastStoreThemeConfig.theme_chatbot !== false && themeKey !== 'default';

  const nextStateKey = `${themeKey}|${enableEffects ? 1 : 0}|${themeChatbot ? 1 : 0}`;
  if (nextStateKey === lastAppliedSeasonalStateKey) {
    return;
  }
  lastAppliedSeasonalStateKey = nextStateKey;

  const root = document.documentElement;
  if (themeKey === 'default') {
    root.removeAttribute('data-seasonal-theme');
  } else {
    root.setAttribute('data-seasonal-theme', themeKey);
  }

  renderSeasonalDecorations(themeKey);
  renderSeasonalParticles(themeKey, enableEffects);

  const chatWin = document.getElementById('aiChatWindow');
  const chatLauncher = document.getElementById('aiChatLauncher');
  const lCostume = document.getElementById('aiRobotLauncherCostume');
  const hCostume = document.getElementById('aiRobotHeaderCostume');
  if (themeChatbot && ROBOT_COSTUMES[themeKey]) {
    if (chatWin) chatWin.setAttribute('data-chatbot-theme', themeKey);
    if (chatLauncher) chatLauncher.setAttribute('data-chatbot-theme', themeKey);
    if (lCostume) lCostume.innerHTML = ROBOT_COSTUMES[themeKey].launcher;
    if (hCostume) hCostume.innerHTML = ROBOT_COSTUMES[themeKey].header;
  } else {
    if (chatWin) chatWin.removeAttribute('data-chatbot-theme');
    if (chatLauncher) chatLauncher.removeAttribute('data-chatbot-theme');
    if (lCostume) lCostume.innerHTML = '';
    if (hCostume) hCostume.innerHTML = '';
  }
}
window.applySeasonalTheme = applySeasonalTheme;

function applyStoreMenuAndLayout(menuCfg = {}) {
  const main = document.querySelector('main');
  const hero = document.querySelector('main > .hero-section');
  const preStrip = document.getElementById('preorder-strip');
  const marquee = document.querySelector('main > .collector-marquee-section');
  const catalog = document.getElementById('catalog');
  const lbwk = document.getElementById('lbwk-zone');
  if (main && hero && catalog && lbwk) {
    const preset = String(menuCfg.layout_preset || 'classic_showroom');
    const anchor = marquee || preStrip || hero;
    const firstEl = preset === 'motorsport_spotlight' ? lbwk : catalog;
    const secondEl = preset === 'motorsport_spotlight' ? catalog : lbwk;
    // Skip DOM re-insertion if sections are already in exact order (prevents full-page white flash/reflow)
    if (anchor.nextElementSibling !== firstEl) {
      anchor.insertAdjacentElement('afterend', firstEl);
    }
    if (firstEl.nextElementSibling !== secondEl) {
      firstEl.insertAdjacentElement('afterend', secondEl);
    }
  }

  const hb = menuCfg.hero_banner;
  const hasDynamicHeroSlides = Boolean(storeSettings?.hero_banners_config?.slides?.some(s => s && s.enabled !== false));
  if (hb && hb.image_url && !hasDynamicHeroSlides) {
    const slide1Img = document.querySelector('.hero-slide[data-slide-index="0"] .hero-img-main');
    if (slide1Img) {
      const nextSrc = resolveStorefrontImageUrl(hb.image_url);
      const curAttr = slide1Img.getAttribute('src') || '';
      if (nextSrc && curAttr !== nextSrc && !slide1Img.src.endsWith(nextSrc)) {
        slide1Img.src = nextSrc;
      }
    }
  }
  const fleetTitle = document.querySelector('.hero-fleet-mobile-bar .fleet-mobile-title');
  if (hb && hb.title && fleetTitle) fleetTitle.textContent = hb.title;

  if (Array.isArray(menuCfg.items) && menuCfg.items.length) {
    const navUl = document.querySelector('ul.header-nav');
    if (navUl) {
      navUl.querySelectorAll('li[data-cms-custom="1"]').forEach(el => el.remove());
      const builtIns = Array.from(navUl.children);
      const idToIdx = { home: 0, preorder: 1, lbwk: 2, f1: 3, chase: 4, utility: 5 };
      menuCfg.items.forEach(item => {
        if (idToIdx[item.id] !== undefined && builtIns[idToIdx[item.id]]) {
          const li = builtIns[idToIdx[item.id]];
          li.style.display = item.visible === false ? 'none' : '';
          const span = li.querySelector('a.header-nav-link > span:first-child') || li.querySelector('a.header-nav-link');
          if (span && item.label && !span.classList.contains('badge-hot-tag')) {
            const firstTxt = li.querySelector('[data-i18n]');
            if (firstTxt && item.label) firstTxt.textContent = item.label;
          }
        } else if (item.visible !== false && item.label) {
          const li = document.createElement('li');
          li.setAttribute('data-cms-custom', '1');
          const isTrackOrder = item.id === 'spx' || item.href === '#track-order' || item.type === 'modal';
          if (isTrackOrder) {
            const labelTxt = item.id === 'spx' && /tra cứu spx/i.test(item.label) ? 'Tra cứu đơn cọc' : item.label;
            li.innerHTML = `<a href="javascript:void(0)" class="header-nav-link" onclick="openTrackingModal()"><span>${escapeHtml(labelTxt)}</span>${item.badge ? ` <span class="badge-hot-tag">${escapeHtml(item.badge)}</span>` : ''}</a>`;
          } else {
            const ext = /^https?:\/\//i.test(item.href || '');
            li.innerHTML = `<a href="${escapeHtml(item.href || '#catalog')}" class="header-nav-link" ${ext ? 'target="_blank" rel="noopener noreferrer"' : ''}><span>${escapeHtml(item.label)}</span>${item.badge ? ` <span class="badge-hot-tag">${escapeHtml(item.badge)}</span>` : ''}</a>`;
          }
          navUl.appendChild(li);
        }
      });
    }
  }
}
window.applyStoreMenuAndLayout = applyStoreMenuAndLayout;

document.addEventListener('DOMContentLoaded', () => {
  const runInitSafe = (label, fn) => {
    try {
      return fn();
    } catch (err) {
      console.warn(`[INIT SAFE:${label}]`, err?.message || err);
      return null;
    }
  };

  runInitSafe('theme', () => applyThemeMode(currentThemeMode, false));
  runInitSafe('lang', () => applySiteLanguage(currentSiteLang, false));
  runInitSafe('chatBar', () => syncChatRetentionBar());
  runInitSafe('cachedSettings', () => {
    if (hydrateStoreSettingsFromCache()) {
      applyStoreSettingsUI();
    }
  });
  runInitSafe('settings', () => loadStoreSettings());
  runInitSafe('ads', () => initStoreSequentialAds());
  runInitSafe('scrollEffects', () => setupScrollEffects());
  runInitSafe('scrollReveal', () => setupScrollReveal());
  runInitSafe('shortcuts', () => setupShortcuts());
  runInitSafe('heroSlider', () => initHeroSlider());
  runInitSafe('navGlider', () => initMagneticNavGlider());
  runInitSafe('megaDropdown', () => setupMegaDropdownPositioning());
  runInitSafe('scrollProgress', () => initScrollProgressBar());
  runInitSafe('counters', () => initInteractiveCounters());
  runInitSafe('showroomCounters', () => initShowroomCounters());
  runInitSafe('parallax', () => init3DParallaxTilt());

  // Hiển thị giao diện ngay lập tức với 0ms trễ từ bộ nhớ đệm sản phẩm chuẩn
  if (Array.isArray(allProducts) && allProducts.length > 0) {
    runInitSafe('cachedGrid', () => {
      renderProductsGrid();
      renderPreOrderQuickRow();
      syncStaticShowcaseProducts();
      updateFilterCounts();
    });
  }

  Promise.resolve(runInitSafe('loadProducts', () => loadProducts()))
    .then(() => {
      runInitSafe('compareBar', () => renderCompareFloatingBar());
      runInitSafe('urlHash', () => checkUrlHashProduct());
    })
    .catch(() => {});

  runInitSafe('filterPills', () => setupFilterPills());
  runInitSafe('countdown', () => setupCountdown());
  runInitSafe('search', () => setupSearch());
  runInitSafe('cartBadge', () => updateCartBadge());
  runInitSafe('wishBadge', () => updateWishlistBadge());
  runInitSafe('preOrderRow', () => renderPreOrderQuickRow());
  runInitSafe('userHeader', () => updateUserHeaderUI());

  if (currentToken) {
    safeFetch('/api/auth/me', { headers: { 'Authorization': `Bearer ${currentToken}` } })
      .then(res => {
        if (res && res.status === 401) {
          currentToken = null;
          currentUser = null;
          try {
            localStorage.removeItem('minigt_token');
            localStorage.removeItem('minigt_user');
          } catch (_) {}
          runInitSafe('guestResetHeader', () => updateUserHeaderUI());
          runInitSafe('guestResetSeasonal', () => applySeasonalTheme(lastStoreThemeConfig));
          return;
        }
        if (res && res.success && res.data) {
          const prevUserId = currentUser ? (currentUser.userId || currentUser.id) : null;
          currentUser = Object.assign({}, currentUser || {}, res.data, {
            hasPassword: Boolean(res.data.hasPassword || currentUser?.hasPassword)
          });
          if (typeof res.data.disable_seasonal_theme === 'boolean') {
            try { localStorage.setItem(SEASONAL_OPTOUT_KEY, res.data.disable_seasonal_theme ? '1' : '0'); } catch (_) {}
          }
          try { localStorage.setItem('minigt_user', JSON.stringify(currentUser)); } catch (_) {}
          updateUserHeaderUI();
          syncSeasonalThemeSwitchUI();
          applySeasonalTheme(lastStoreThemeConfig);
          syncChatRetentionBar();

          const hasCloudArrays = Array.isArray(res.data.cartData) || Array.isArray(res.data.wishlistData);
          if (hasCloudArrays) {
            applyCloudAccountState(res.data);
          } else if (cart.length > 0 || wishlist.length > 0) {
            pushAccountStateToCloudNow({ merge: true });
          }
          lastCloudStatePullAt = Date.now();
          if (typeof fetchCustomerNotificationsFromDb === 'function') {
            fetchCustomerNotificationsFromDb().catch(() => {});
          }

          const nextUserId = currentUser.userId || currentUser.id;
          if (prevUserId !== nextUserId && typeof syncChatSessionOnAuthChange === 'function') {
            syncChatSessionOnAuthChange();
          } else if (isChatOpen && typeof loadChatHistory === 'function') {
            loadChatHistory(true);
          }
        }
      }).catch(() => {});
  }
  runInitSafe('gsi', () => initGoogleIdentityServices());
  runInitSafe('orderWatcher', () => initCustomerRealtimeOrderWatcher());
  runInitSafe('livePopup', () => initLiveCollectorActivityPopup());
  runInitSafe('botGreetings', () => initCuteBotGreetings());

  document.addEventListener('keydown', (event) => {
    const lb = document.getElementById('productGalleryLightbox');
    if (lb && lb.classList.contains('active')) {
      if (event.key === 'Escape') {
        event.preventDefault();
        closeStorefrontGalleryLightbox();
        return;
      }
      if (event.key === 'ArrowLeft') {
        event.preventDefault();
        stepStorefrontGalleryLightbox(-1);
        return;
      }
      if (event.key === 'ArrowRight') {
        event.preventDefault();
        stepStorefrontGalleryLightbox(1);
        return;
      }
    }
    if (event.key !== 'Escape') return;
    const activeModal = Array.from(document.querySelectorAll('.modal-overlay.active')).pop();
    if (activeModal) closeModal(activeModal.id);
    else if (document.getElementById('mobileNavDrawer')?.classList.contains('active')) closeMobileNav();
  });

  // Đóng modal khi bấm overlay
  document.querySelectorAll('.modal-overlay').forEach(overlay => {
    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) {
        closeModal(overlay.id);
      }
    });
  });
});

// =====================================================================
// 19. HYBRID AI SUPPORT CHATBOX CLIENT v5.1 (ZERO-FLICKER CARDS + MOBILE SHEET + AUTH GUARD + LIVE SYNC)
// - Không bao giờ mất thẻ xe Mini-Card (nhúng trực tiếp trong .chat-bubble-row.bot-msg + khóa chống race condition loadChatHistory)
// - Phân lập phiên chat riêng theo từng tài khoản (không rò rỉ lịch sử khi đổi tài khoản)
// - Bắt buộc đăng nhập mới thêm xe vào giỏ hàng (+ tự động thêm ngay sau khi đăng nhập xong)
// - Đồng bộ 100% thời gian thực khi Admin Thêm / Sửa giá / Sửa tồn kho / Xóa sản phẩm (catalogSig + refreshRenderedChatProductCards)
// - Trải nghiệm Mobile Bottom-Sheet mượt mà (visualViewport chống bàn phím ảo che khung nhập, 16px chống zoom iOS)
// =====================================================================
let chatPollTimer = null;
let isChatOpen = false;
let isSendingChatMsg = false;
let lastSyncedChatMsgId = 0;
let hasLoadedChatHistory = false;
let chatHistoryLoadGen = 0;
let activeRenderedSessionId = '';
let lastKnownChatCatalogSig = '';
const renderedChatMsgIds = new Set();

function getChatSessionId() {
  if (isCustomerAuthenticated()) {
    const u = (typeof api !== 'undefined' && api && typeof api.getCurrentUser === 'function')
      ? api.getCurrentUser()
      : currentUser;
    const numericUid = u ? parseInt(u.userId ?? u.id, 10) : 0;
    if (Number.isFinite(numericUid) && numericUid > 0) {
      return `mgt_chat_user_${numericUid}`;
    }
    const cleanEmail = (u && (u.email || u.Email))
      ? String(u.email || u.Email).trim().toLowerCase().replace(/[^a-z0-9_-]/g, '_')
      : '';
    if (cleanEmail) {
      return `mgt_chat_email_${cleanEmail}`;
    }
  }

  let guestSid = null;
  try {
    guestSid = localStorage.getItem('minigt_chat_guest_sid') || sessionStorage.getItem('minigt_chat_session_guest');
    if (!guestSid) {
      guestSid = 'mgt_guest_' + Date.now() + '_' + Math.random().toString(36).slice(2, 8);
    }
    localStorage.setItem('minigt_chat_guest_sid', guestSid);
    sessionStorage.setItem('minigt_chat_session_guest', guestSid);
  } catch (_) {
    guestSid = 'mgt_chat_guest_fallback';
  }
  return guestSid;
}

function renderDefaultChatWelcomeHTML() {
  return `
    <div class="chat-bubble-row bot-msg" data-welcome="1">
      <span class="chat-sender-tag bot"><i class="fa-solid fa-wand-magic-sparkles"></i> Bé Bot AI Săn Xe</span>
      <div class="chat-bubble">Dạ <strong>MINI GT STORE BIÊN HÒA</strong> xin chào anh/chị!<br>Em là <strong>Bé Bot AI</strong> chuyên gia mô hình 1:64. Em đọc hiểu và giải đáp tức thì:<br>• Tra cứu tồn kho &amp; giá <strong>Box / Card</strong>, <strong>Mã giảm giá</strong>, <strong>Đơn hàng</strong><br>• Tư vấn xe theo tầm giá, combo quà tặng, F1, LBWK, Pop Race...<br>• Câu hỏi đặc biệt em sẽ báo ngay lên <strong>Admin Thịnh &amp; Nam</strong> (trong lúc chờ anh/chị vẫn hỏi em tiếp thoải mái ạ!).</div>
      <span class="chat-bubble-time">Vừa xong</span>
    </div>
  `;
}

function getPendingGuestChatSessionId() {
  if (!isCustomerAuthenticated()) return '';
  try {
    const g = String(localStorage.getItem('minigt_chat_guest_sid') || sessionStorage.getItem('minigt_chat_session_guest') || '').trim();
    return /^mgt_guest_[a-zA-Z0-9_-]{6,64}$/.test(g) ? g : '';
  } catch (_) {
    return '';
  }
}

function clearPendingGuestChatSessionId() {
  try {
    localStorage.removeItem('minigt_chat_guest_sid');
    sessionStorage.removeItem('minigt_chat_session_guest');
  } catch (_) {}
}

let pendingGuestChatMergeMeta = null;

function renderChatGuestMergeBanner(meta) {
  pendingGuestChatMergeMeta = (meta && meta.guestSessionId) ? meta : null;
  const banner = document.getElementById('aiChatGuestMergeBanner');
  const txtEl = document.getElementById('aiChatGuestMergeText');
  if (!banner) return;
  if (!pendingGuestChatMergeMeta || !isCustomerAuthenticated()) {
    banner.style.display = 'none';
    return;
  }
  const cnt = Number(pendingGuestChatMergeMeta.messageCount || 0);
  const preview = pendingGuestChatMergeMeta.preview ? ` (“${pendingGuestChatMergeMeta.preview.slice(0, 48)}${pendingGuestChatMergeMeta.preview.length > 48 ? '…' : ''}”)` : '';
  if (txtEl) {
    txtEl.textContent = `Phát hiện ${cnt > 0 ? cnt + ' tin nhắn' : 'cuộc trò chuyện'} bạn vừa nhắn trước khi đăng nhập${preview}. Gộp vào lịch sử tài khoản này?`;
  }
  banner.style.display = 'flex';
}

async function handleGuestChatMergeDecision(action) {
  const guestSessionId = pendingGuestChatMergeMeta?.guestSessionId || getPendingGuestChatSessionId();
  if (!guestSessionId) {
    renderChatGuestMergeBanner(null);
    return;
  }
  const okBtn = document.getElementById('btnGuestMergeConfirm');
  const skipBtn = document.getElementById('btnGuestMergeDiscard');
  if (okBtn) okBtn.disabled = true;
  if (skipBtn) skipBtn.disabled = true;
  try {
    const res = await api.post('/api/chat/merge-guest', { guestSessionId, action });
    clearPendingGuestChatSessionId();
    renderChatGuestMergeBanner(null);
    if (action === 'merge') {
      showToast(res?.message || 'Đã gộp phiên trò chuyện vào lịch sử tài khoản!', 'success');
      await loadChatHistory(true);
    } else {
      showToast('Đã giữ riêng cuộc trò chuyện hiện tại của tài khoản.', 'info');
    }
  } catch (err) {
    showToast('Chưa thể xử lý gộp hội thoại: ' + (err.message || 'lỗi kết nối'), 'error');
  } finally {
    if (okBtn) okBtn.disabled = false;
    if (skipBtn) skipBtn.disabled = false;
  }
}
window.handleGuestChatMergeDecision = handleGuestChatMergeDecision;

function syncChatSessionOnAuthChange() {
  chatHistoryLoadGen++;
  hasLoadedChatHistory = false;
  lastSyncedChatMsgId = 0;
  renderedChatMsgIds.clear();
  activeRenderedSessionId = getChatSessionId();
  if (!isCustomerAuthenticated()) {
    renderChatGuestMergeBanner(null);
  }
  if (typeof syncChatRetentionBar === 'function') syncChatRetentionBar();

  const box = document.getElementById('aiChatMessages');
  if (box) {
    box.innerHTML = renderDefaultChatWelcomeHTML();
  }
  updateChatStatusUI('bot_active', 0);

  // Tự động gộp đoạn chat vãng lai trên máy này vào tài khoản ngay khi khách đăng nhập (kể cả lúc khung chat đang đóng)
  if (isChatOpen || getPendingGuestChatSessionId()) {
    loadChatHistory(true);
  }
}

function syncMobileChatViewport() {
  const win = document.getElementById('aiChatWindow');
  const isMob = window.innerWidth <= 768;
  document.body.classList.toggle('ai-chat-mobile-open', Boolean(isChatOpen && isMob));

  if (!win) return;
  if (!isChatOpen || !isMob) {
    win.style.removeProperty('--ai-vv-height');
    win.style.removeProperty('--ai-vv-bottom');
    return;
  }

  if (window.visualViewport) {
    const vv = window.visualViewport;
    const keyboardOffset = Math.max(0, Math.round(window.innerHeight - (vv.height + vv.offsetTop)));
    const sheetHeight = Math.max(300, Math.round(vv.height - (keyboardOffset > 40 ? 0 : 6)));
    win.style.setProperty('--ai-vv-height', `${sheetHeight}px`);
    win.style.setProperty('--ai-vv-bottom', `${keyboardOffset}px`);
    if (keyboardOffset > 40) {
      requestAnimationFrame(() => scrollChatToBottom());
    }
  }
}

function toggleAiChatExpand(forceState) {
  const win = document.getElementById('aiChatWindow');
  const btn = document.getElementById('btnChatExpand');
  if (!win || window.innerWidth <= 768) return;
  const nextExpanded = typeof forceState === 'boolean'
    ? forceState
    : !win.classList.contains('is-expanded');
  win.classList.toggle('is-expanded', nextExpanded);
  if (btn) {
    btn.title = nextExpanded ? 'Thu gọn khung chat' : 'Phóng to khung chat';
    btn.innerHTML = nextExpanded
      ? '<i class="fa-solid fa-down-left-and-up-right-to-center"></i>'
      : '<i class="fa-solid fa-up-right-and-down-left-from-center"></i>';
  }
  try { localStorage.setItem('minigt_ai_chat_expanded', nextExpanded ? '1' : '0'); } catch (_) {}
}
window.toggleAiChatExpand = toggleAiChatExpand;

if (typeof window !== 'undefined') {
  window.addEventListener('resize', syncMobileChatViewport, { passive: true });
  if (window.visualViewport) {
    window.visualViewport.addEventListener('resize', syncMobileChatViewport, { passive: true });
    window.visualViewport.addEventListener('scroll', syncMobileChatViewport, { passive: true });
  }
}

function mergeServerProductCardsIntoCatalog(cards) {
  if (!Array.isArray(cards) || cards.length === 0) return;
  if (!Array.isArray(allProducts)) allProducts = [];

  cards.forEach(c => {
    if (!c || !c.sku) return;
    const normCard = (window.api && typeof window.api.normalizeProductObject === 'function')
      ? window.api.normalizeProductObject(c)
      : c;
    const cId = Number(normCard.ProductId || normCard.id || 0);
    const cSku = String(normCard.Sku || normCard.sku || '').toUpperCase();
    const existIdx = allProducts.findIndex(p =>
      (cId > 0 && Number(p.ProductId || p.id) === cId) ||
      (cSku && String(p.Sku || p.sku || '').toUpperCase() === cSku)
    );
    if (existIdx >= 0) {
      const prevProd = allProducts[existIdx];
      const prevImgs = prevProd.images || prevProd.Images;
      const prevCardImg = prevProd.cardImageUrl || prevProd.CardImageUrl || null;
      allProducts[existIdx] = Object.assign({}, prevProd, normCard);
      if (Array.isArray(prevImgs) && prevImgs.length > 1) {
        allProducts[existIdx].images = prevImgs;
        allProducts[existIdx].Images = prevImgs;
      }
      // Không để thẻ sản phẩm rút gọn từ AI Chat ghi đè mất ảnh Vỉ Card của sản phẩm
      if (!allProducts[existIdx].cardImageUrl && prevCardImg) {
        allProducts[existIdx].cardImageUrl = prevCardImg;
        allProducts[existIdx].CardImageUrl = prevCardImg;
      }
    } else {
      allProducts.unshift(normCard);
    }
  });
}

function handleChatCatalogSignature(catalogSig) {
  if (!catalogSig) return;
  const sig = String(catalogSig);
  if (lastKnownChatCatalogSig && lastKnownChatCatalogSig !== sig) {
    lastKnownChatCatalogSig = sig;
    if (typeof loadProducts === 'function') {
      loadProducts().catch(() => {});
    }
    return;
  }
  lastKnownChatCatalogSig = sig;
}

// Lắng nghe tín hiệu Real-time khi Admin trả lời hoặc cập nhật sản phẩm ở Tab Quản trị
window.addEventListener('minigt:realtime', (ev) => {
  const detail = ev && ev.detail;
  if (!detail) return;
  if (detail.type === 'CHAT_ADMIN_REPLIED' || detail.type === 'CHAT_STATUS_CHANGED') {
    if (isChatOpen) {
      pollChatMessages();
    } else {
      const dot = document.getElementById('aiChatPulseDot');
      if (dot) dot.style.display = 'block';
    }
  } else if (detail.type === 'CHAT_GUEST_MERGED') {
    clearPendingGuestChatSessionId();
    renderChatGuestMergeBanner(null);
    if (isChatOpen && typeof loadChatHistory === 'function') {
      loadChatHistory(true);
    }
  } else if (detail.type === 'PRODUCTS_UPDATED') {
    if (typeof refreshRenderedChatProductCards === 'function') {
      setTimeout(refreshRenderedChatProductCards, 120);
    }
  }
});

let lastChatActivityAt = 0;
let currentChatConvStatus = 'bot';
let isChatPollInFlight = false;

function getAdaptiveChatPollDelay() {
  if (currentChatConvStatus === 'waiting_admin' || currentChatConvStatus === 'admin_joined') {
    return 3500;
  }
  return (Date.now() - lastChatActivityAt < 20000) ? 3500 : 7000;
}

function scheduleNextChatPoll() {
  if (chatPollTimer) {
    clearTimeout(chatPollTimer);
    chatPollTimer = null;
  }
  if (!isChatOpen) return;
  if (typeof document !== 'undefined' && document.hidden) return;
  chatPollTimer = setTimeout(async () => {
    await pollChatMessages();
    scheduleNextChatPoll();
  }, getAdaptiveChatPollDelay());
}

// Tạm dừng polling khi tab trình duyệt ẩn và đồng bộ ngay lập tức khi khách quay lại tab
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    if (chatPollTimer) {
      clearTimeout(chatPollTimer);
      chatPollTimer = null;
    }
    return;
  }
  if (isChatOpen && !isSendingChatMsg) {
    pollChatMessages();
    scheduleNextChatPoll();
    if (typeof tickChatPayosTimers === 'function' && document.querySelector('.payos-card-timer[data-payos-expires]:not([data-payos-done="1"])')) {
      tickChatPayosTimers();
    }
  } else if (!isChatOpen && typeof checkChatUnreadCount === 'function') {
    checkChatUnreadCount();
  }
});

function initCuteBotGreetings() {
  const greetEl = document.getElementById('aiLauncherGreeting');
  if (!greetEl) return;
  if (window.innerWidth <= 768) return; // Bong bóng chào ẩn trên mobile, tắt interval để tiết kiệm pin & chống giật
  const greetings = [
    'Hỏi Bé Bot 1:64 nè!',
    'Tra cứu giá Box / Card',
    'Tư vấn xe F1 & LBWK',
    'Săn mã giảm giá hot',
    'Hỗ trợ Săn Xe 24/7'
  ];
  let gIdx = 0;

  const hideGreetingBubble = () => {
    greetEl.classList.add('is-auto-hidden');
  };

  setTimeout(hideGreetingBubble, 5000);
  window.addEventListener('scroll', () => {
    if (window.scrollY > 120) hideGreetingBubble();
  }, { passive: true });

  setInterval(() => {
    if (isChatOpen || document.hidden || window.innerWidth <= 768 || greetEl.classList.contains('is-auto-hidden')) return;
    gIdx = (gIdx + 1) % greetings.length;
    greetEl.textContent = greetings[gIdx];
  }, 5500);
}

async function openQuickViewBySku(skuCode) {
  if (!skuCode) return;
  const cleanSku = String(skuCode).replace(/^[#\[|\]]+/g, '').trim().toUpperCase();
  let matched = Array.isArray(allProducts)
    ? allProducts.find(p => String(p.Sku || p.sku || '').toUpperCase() === cleanSku)
    : null;

  if (!matched && typeof loadProducts === 'function') {
    try {
      await loadProducts();
      matched = Array.isArray(allProducts)
        ? allProducts.find(p => String(p.Sku || p.sku || '').toUpperCase() === cleanSku)
        : null;
    } catch (_) {}
  }

  if (matched) {
    openQuickView(matched.ProductId || matched.id);
  } else {
    showToast(`Mẫu xe #${cleanSku} hiện không còn trên kệ cửa hàng!`, 'info');
  }
}
window.openQuickViewBySku = openQuickViewBySku;

function openAiChat(focusInput = true) {
  const win = document.getElementById('aiChatWindow');
  const launcher = document.getElementById('aiChatLauncher');
  const dot = document.getElementById('aiChatPulseDot');
  const zaloBtn = document.getElementById('zaloSideAppBtn');
  if (!win) return;

  isChatOpen = true;
  if (window.innerWidth > 768) {
    try {
      if (localStorage.getItem('minigt_ai_chat_expanded') === '1') {
        toggleAiChatExpand(true);
      }
    } catch (_) {}
  }
  win.classList.add('active');
  win.style.zIndex = '100030';
  if (launcher) launcher.classList.add('active');
  if (zaloBtn) zaloBtn.classList.add('active');
  if (dot) dot.style.display = 'none';
  if (typeof renderChatUnreadBadge === 'function') renderChatUnreadBadge(0);

  syncMobileChatViewport();

  const curSid = getChatSessionId();
  lastChatActivityAt = Date.now();
  if (!hasLoadedChatHistory || activeRenderedSessionId !== curSid) {
    loadChatHistory(false);
  } else {
    pollChatMessages();
  }

  scheduleNextChatPoll();

  scrollChatToBottom();

  if (focusInput && window.innerWidth > 768) {
    setTimeout(() => {
      const input = document.getElementById('aiChatInput');
      if (input) input.focus();
    }, 200);
  }
}
window.openAiChat = openAiChat;

function closeAiChat() {
  const win = document.getElementById('aiChatWindow');
  const launcher = document.getElementById('aiChatLauncher');
  const zaloBtn = document.getElementById('zaloSideAppBtn');
  if (!win) return;

  isChatOpen = false;
  win.classList.remove('active');
  win.style.removeProperty('z-index');
  if (launcher) launcher.classList.remove('active');
  if (zaloBtn) zaloBtn.classList.remove('active');
  if (chatPollTimer) {
    clearTimeout(chatPollTimer);
    chatPollTimer = null;
  }
  const input = document.getElementById('aiChatInput');
  if (input) input.blur();
  syncMobileChatViewport();
}
window.closeAiChat = closeAiChat;

function toggleAiChat() {
  if (isChatOpen) {
    closeAiChat();
  } else {
    openAiChat(true);
  }
}
window.toggleAiChat = toggleAiChat;

// Tự động thu gọn Chat Box AI khi khách nhấn ra ngoài vùng chat / chuyển thao tác khác (nhấn lại launcher sẽ mở đúng phiên chat chung)
(function initAiChatAutoDismiss() {
  if (window.__aiChatAutoDismissBound) return;
  window.__aiChatAutoDismissBound = true;

  document.addEventListener('pointerdown', (e) => {
    if (!isChatOpen) return;
    const win = document.getElementById('aiChatWindow');
    const launcher = document.getElementById('aiChatLauncher');
    const zaloBtn = document.getElementById('zaloSideAppBtn');
    const path = typeof e.composedPath === 'function' ? e.composedPath() : [];
    const target = e.target;

    if (
      (win && (path.includes(win) || win.contains(target))) ||
      (launcher && (path.includes(launcher) || launcher.contains(target))) ||
      (zaloBtn && (path.includes(zaloBtn) || zaloBtn.contains(target)))
    ) {
      return;
    }

    // Không đóng ngược nếu khách vừa bấm đúng nút chủ động mở Chat AI (menu Tiện ích, footer, toast...)
    const el = target && target.nodeType === 1 ? target : target?.parentElement;
    if (el) {
      if (el.closest('.store-toast, .toast-container, #toastContainer, [data-keep-ai-chat="1"]')) return;
      const triggerEl = el.closest('[onclick]');
      if (triggerEl) {
        const oc = String(triggerEl.getAttribute('onclick') || '');
        if (/(openAiChat|toggleAiChat|openAiChatForOrderSupport)/.test(oc)) return;
      }
    }

    closeAiChat();
  }, true);

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && isChatOpen) {
      closeAiChat();
    }
  });
})();

function renderChatUnreadBadge(count, previewText = '') {
  const badge = document.getElementById('aiChatUnreadBadge');
  const greeting = document.getElementById('aiLauncherGreeting');
  const n = Math.max(0, parseInt(count, 10) || 0);
  if (badge) {
    if (n > 0 && !isChatOpen) {
      badge.textContent = n > 9 ? '9+' : String(n);
      badge.style.display = 'inline-block';
    } else {
      badge.style.display = 'none';
    }
  }
  if (greeting) {
    if (n > 0 && !isChatOpen && previewText) {
      greeting.textContent = previewText.length > 34 ? `${previewText.slice(0, 34)}…` : previewText;
    } else if (n === 0) {
      greeting.textContent = 'Hỏi Bé Bot 1:64 nè!';
    }
  }
}

let _chatUnreadPollTimer = null;
let _lastChatUnreadCheckAt = 0;
async function checkChatUnreadCount() {
  if (isChatOpen || document.hidden) return;
  const now = Date.now();
  if (now - _lastChatUnreadCheckAt < 12000) return;
  _lastChatUnreadCheckAt = now;
  try {
    const sessionId = getChatSessionId();
    if (!sessionId) return;
    const res = await api.get('/api/chat/unread-count', { sessionId });
    if (res && res.data) {
      renderChatUnreadBadge(res.data.unreadCount, res.data.latestPreview);
    }
  } catch (_) {}
}

function startChatUnreadBackgroundMonitor() {
  if (_chatUnreadPollTimer) return;
  setTimeout(() => checkChatUnreadCount(), 3500);
  _chatUnreadPollTimer = setInterval(checkChatUnreadCount, 35000);
}
if (typeof window !== 'undefined') {
  window.addEventListener('DOMContentLoaded', startChatUnreadBackgroundMonitor);
  if (document.readyState !== 'loading') startChatUnreadBackgroundMonitor();
}

function getSmartChatTypingLabel(text) {
  const norm = String(text || '').toLowerCase();
  if (/\b0[35789]\d{7,9}\b/.test(norm) || /xác nhận|lên đơn|chốt đơn|cọc 30|full 100|đặt lại đơn/.test(norm)) {
    return 'Bé Bot đang đối chiếu địa chỉ & tạo đơn...';
  }
  if (/spx|vận đơn|đơn hàng|mgt-20|đã chuyển|duyệt chưa/.test(norm)) {
    return 'Bé Bot đang kiểm tra đơn & mã SPX...';
  }
  if (/mgt|pr\d|giá|còn hàng|bản box|bản card|bản vỉ|giỏ hàng|voucher|mã giảm/.test(norm)) {
    return 'Bé Bot đang tra kho 1:64 sống...';
  }
  return 'Bé Bot đang suy nghĩ...';
}

function openOrderFromChat(orderCode) {
  if (!orderCode) return;
  const cleanCode = String(orderCode).replace(/^[#\[|\]]+/g, '').trim().toUpperCase();
  if (typeof openMyOrdersModal === 'function') {
    openMyOrdersModal();
    setTimeout(() => {
      const allCards = Array.from(document.querySelectorAll('.customer-order-card'));
      const targetCard = allCards.find(el => el.textContent.includes(cleanCode));
      if (targetCard) {
        targetCard.scrollIntoView({ behavior: 'smooth', block: 'center' });
        targetCard.style.outline = '2.5px solid #2563eb';
        targetCard.style.boxShadow = '0 0 20px rgba(37,99,235,0.3)';
        setTimeout(() => {
          targetCard.style.outline = '';
          targetCard.style.boxShadow = '';
        }, 2500);
      }
    }, 450);
  }
}
window.openOrderFromChat = openOrderFromChat;

async function openAiChatForOrderSupport(orderCode) {
  if (!orderCode) return;
  const cleanCode = String(orderCode).replace(/^[#\[|\]]+/g, '').trim().toUpperCase();

  // 1. Tự động đóng các modal che khuất (Đơn hàng của tôi, Chi tiết đơn, Checkout...) để lộ Khung Chat AI chính diện
  if (typeof closeModal === 'function') {
    closeModal('myOrdersModal');
    closeModal('checkoutModal');
    closeModal('quickViewModal');
    closeModal('editOrderShippingModal');
  }
  const activeModals = document.querySelectorAll('.modal-overlay.active');
  activeModals.forEach(m => m.classList.remove('active'));

  // 2. Mở DỨT KHOÁT và tức thì khung Chat AI lên trên cùng
  openAiChat(false);

  // 3. Đảm bảo z-index và hiển thị chắc chắn không bị che khuất
  const win = document.getElementById('aiChatWindow');
  if (win) {
    win.classList.add('active');
    win.style.zIndex = '100030';
  }

  // 4. Nếu lịch sử chat chưa nạp xong, chủ động đợi nạp để không bị ghi đè race condition
  if (typeof loadChatHistory === 'function' && !hasLoadedChatHistory) {
    try { await loadChatHistory(false); } catch (_) {}
  }

  // 5. Tự động điền câu hỏi tra cứu đơn và gửi ngay lập tức tới Bé Bot
  const input = document.getElementById('aiChatInput');
  if (input) {
    input.value = `Kiểm tra chi tiết đơn hàng #${cleanCode} và tiến trình giao SPX`;
    setTimeout(() => {
      if (typeof handleSendChatMessage === 'function') {
        handleSendChatMessage();
      }
      scrollChatToBottom();
    }, 120);
  }
}
window.openAiChatForOrderSupport = openAiChatForOrderSupport;

function extractSkusFromChatText(text) {
  if (!text) return [];
  const matches = [...String(text).matchAll(/\[([A-Z0-9][A-Z0-9\-_]{1,22})\]/gi)].map(m => m[1].toUpperCase());
  const out = [];
  matches.forEach(s => {
    if (s === 'SKU' || s === 'ESCALATE') return;
    if (!out.includes(s)) out.push(s);
  });
  return out;
}

let _chatPayosTimerInterval = null;
const _chatPayosLastPollAt = {};
const _chatPayosInFlight = {};
const PAYOS_WARNED_STORAGE_KEY = 'minigt_payos_warned_orders_v1';

function hasWarnedPayosOrder(orderCode) {
  try {
    const arr = JSON.parse(localStorage.getItem(PAYOS_WARNED_STORAGE_KEY) || '[]');
    return Array.isArray(arr) && arr.includes(String(orderCode || '').toUpperCase());
  } catch (_) {
    return false;
  }
}

const PAYOS_TOASTED_STORAGE_KEY = 'minigt_chat_payos_toasted_v1';

function hasToastedPayosOrder(orderCode) {
  const code = String(orderCode || '').toUpperCase();
  if (!code) return false;
  try {
    const arr = JSON.parse(localStorage.getItem(PAYOS_TOASTED_STORAGE_KEY) || '[]');
    return Array.isArray(arr) && arr.includes(code);
  } catch (_) { return false; }
}

function markToastedPayosOrder(orderCode) {
  const code = String(orderCode || '').toUpperCase();
  if (!code) return;
  try {
    const arr = JSON.parse(localStorage.getItem(PAYOS_TOASTED_STORAGE_KEY) || '[]');
    const next = Array.isArray(arr) ? arr.filter(x => x !== code) : [];
    next.push(code);
    localStorage.setItem(PAYOS_TOASTED_STORAGE_KEY, JSON.stringify(next.slice(-40)));
  } catch (_) {}
}

function markWarnedPayosOrder(orderCode) {
  const code = String(orderCode || '').toUpperCase();
  if (!code) return;
  try {
    const arr = JSON.parse(localStorage.getItem(PAYOS_WARNED_STORAGE_KEY) || '[]');
    const next = Array.isArray(arr) ? arr.filter(x => x !== code) : [];
    next.push(code);
    localStorage.setItem(PAYOS_WARNED_STORAGE_KEY, JSON.stringify(next.slice(-30)));
  } catch (_) {}
}

function showChatPayosExpiringWarningOnce(orderCode, amountNumber) {
  const code = String(orderCode || '').trim().toUpperCase();
  if (!code || hasWarnedPayosOrder(code)) return;
  const box = document.getElementById('aiChatMessages');
  if (!box || box.querySelector(`[data-payos-warn="${code}"]`)) return;
  markWarnedPayosOrder(code);

  const amtTxt = Number(amountNumber) > 0 ? ` **${formatVND(amountNumber)}**` : '';
  const warnText = `⏰ **Sắp hết hạn giữ kho (còn dưới 1 phút)!**\nĐơn hàng **#${code}** chưa ghi nhận thanh toán${amtTxt} qua PayOS. Anh/chị hoàn tất chuyển khoản sớm để tránh hệ thống tự động hủy đơn & nhả tồn kho nhé!`;
  const nowStr = new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
  const row = renderChatMessageBubble('bot', 'Bé Bot AI Săn Xe', warnText, nowStr, { isLocalWarning: true });
  row.dataset.payosWarn = code;
  box.appendChild(row);
  scrollChatToBottom();
}

function updateChatSuggestionsForOrderState(orderCode, state) {
  const box = document.getElementById('aiChatMessages');
  if (!box || typeof renderChatSuggestions !== 'function') return;
  const nextChips = state === 'PAID'
    ? [`Kiểm tra đơn #${orderCode}`, 'Xe nào đang có sẵn?', 'Shop có mã giảm giá không?']
    : [`Đặt lại đơn #${orderCode}`, 'Xe nào đang có sẵn?', 'Shop có mã giảm giá không?'];
  box.querySelectorAll('.ai-chat-inline-suggestions').forEach(el => el.remove());
  const suggEl = renderChatSuggestions(nextChips);
  if (suggEl) box.appendChild(suggEl);
}

function lockChatPayosCardVisualState(cardEl, orderCode, state) {
  if (!cardEl) return;
  const safeCode = escapeHtml(orderCode);
  const qrWrap = cardEl.querySelector('.payos-card-qr-wrap');
  const openBtn = cardEl.querySelector('.btn-chat-payos-open');
  const checkBtn = cardEl.querySelector('.btn-chat-payos-check');

  if (state === 'PAID') {
    cardEl.classList.add('is-paid-locked');
    cardEl.classList.remove('is-expired-locked');
    if (qrWrap && !qrWrap.classList.contains('is-paid-locked')) {
      qrWrap.classList.add('is-paid-locked');
      qrWrap.innerHTML = `
        <div class="payos-qr-state-stamp is-paid">
          <i class="fa-solid fa-circle-check"></i>
          <div>
            <strong>ĐÃ ĐỐI SOÁT THANH TOÁN</strong>
            <span>Mã QR đã khóa tự động để chống chuyển nhầm 2 lần</span>
          </div>
        </div>
      `;
    }
    if (openBtn) {
      const viewBtn = document.createElement('button');
      viewBtn.type = 'button';
      viewBtn.className = 'btn-chat-payos-view';
      viewBtn.innerHTML = '<i class="fa-solid fa-box-open"></i> Xem chi tiết đơn';
      viewBtn.onclick = () => {
        if (typeof openOrderFromChat === 'function') openOrderFromChat(orderCode);
      };
      openBtn.replaceWith(viewBtn);
    }
    if (checkBtn) {
      checkBtn.innerHTML = '<i class="fa-solid fa-truck-fast"></i> Cập nhật vận đơn SPX';
    }
  } else if (state === 'CANCELLED') {
    cardEl.classList.add('is-expired-locked');
    if (qrWrap && !qrWrap.classList.contains('is-expired-locked')) {
      qrWrap.classList.add('is-expired-locked');
      qrWrap.innerHTML = `
        <div class="payos-qr-state-stamp is-cancelled">
          <i class="fa-solid fa-hourglass-end"></i>
          <div>
            <strong>HẾT HẠN 5 PHÚT — ĐƠN ĐÃ HỦY</strong>
            <span>Tồn kho đã tự hoàn lại — không chuyển khoản vào mã cũ này</span>
          </div>
        </div>
      `;
    }
    if (openBtn) {
      openBtn.classList.add('is-disabled');
      openBtn.setAttribute('aria-disabled', 'true');
      openBtn.removeAttribute('href');
    }
  }
}

function formatPayosCountdownText(remainSec) {
  const sec = Math.max(0, Math.floor(Number(remainSec || 0)));
  const mm = String(Math.floor(sec / 60)).padStart(2, '0');
  const ss = String(sec % 60).padStart(2, '0');
  return `${mm}:${ss}`;
}

function tickChatPayosTimers() {
  const timers = document.querySelectorAll('.payos-card-timer[data-payos-expires]');
  let activeCount = 0;
  const now = Date.now();
  timers.forEach((el) => {
    if (el.dataset.payosDone === '1') return;
    const expMs = Number(el.dataset.payosExpires || 0);
    if (!expMs) return;
    const orderCode = el.dataset.payosOrder;
    const remainSec = Math.max(0, Math.ceil((expMs - now) / 1000));
    if (remainSec > 0) {
      activeCount++;
      el.innerHTML = `<i class="fa-regular fa-clock"></i> ${formatPayosCountdownText(remainSec)}`;
      el.classList.toggle('is-urgent', remainSec <= 60);

      // Mốc sắp hết hạn (<= 60 giây): đối soát thật với Backend trước rồi mới hiện đúng 1 lần cảnh báo nếu vẫn UNPAID
      if (orderCode && remainSec <= 60 && el.dataset.warnChecked !== '1' && !hasWarnedPayosOrder(orderCode)) {
        el.dataset.warnChecked = '1';
        _chatPayosLastPollAt[orderCode] = now;
        checkChatPayosOrderStatus(orderCode, null, { silent: true, warnIfUnpaid: true });
      } else if (orderCode && isChatOpen && !document.hidden) {
        // Tự động đối soát ngầm mỗi 6 giây khi thẻ PayOS đang chờ thanh toán (tự dừng khi Paid/Cancelled)
        const lastPoll = _chatPayosLastPollAt[orderCode] || 0;
        if (now - lastPoll >= 6000 && !_chatPayosInFlight[orderCode]) {
          _chatPayosLastPollAt[orderCode] = now;
          checkChatPayosOrderStatus(orderCode, null, { silent: true });
        }
      }
    } else {
      el.dataset.payosDone = '1';
      el.classList.remove('is-urgent');
      el.classList.add('is-expired');
      el.innerHTML = '<i class="fa-solid fa-hourglass-end"></i> Hết hạn 5p';
      const card = el.closest('.ai-chat-payos-card');
      const openBtn = card ? card.querySelector('.btn-chat-payos-open') : null;
      if (openBtn) {
        openBtn.classList.add('is-disabled');
        openBtn.setAttribute('aria-disabled', 'true');
        openBtn.removeAttribute('href');
      }
      if (orderCode && el.dataset.autoChecked !== '1') {
        el.dataset.autoChecked = '1';
        checkChatPayosOrderStatus(orderCode, null, { silent: true });
      }
    }
  });
  if (activeCount === 0 && _chatPayosTimerInterval) {
    clearInterval(_chatPayosTimerInterval);
    _chatPayosTimerInterval = null;
  }
}

function ensureChatPayosTimersRunning() {
  if (typeof document === 'undefined') return;
  setTimeout(() => {
    tickChatPayosTimers();
    if (!_chatPayosTimerInterval && document.querySelector('.payos-card-timer[data-payos-expires]:not([data-payos-done="1"])')) {
      _chatPayosTimerInterval = setInterval(tickChatPayosTimers, 1000);
    }
  }, 50);
}

function syncLatestChatPayosCardsOnce() {
  if (typeof document === 'undefined') return;
  const box = document.getElementById('aiChatMessages');
  if (!box) return;
  // Silently hydrate recent PayOS cards from history (locks already-paid/expired QRs without firing stale toasts or overwriting latest suggestions)
  const cards = Array.from(box.querySelectorAll('.ai-chat-payos-card[data-payos-order]')).slice(-5);
  cards.forEach((card) => {
    const code = card.dataset.payosOrder;
    if (code && !card.classList.contains('is-paid-locked') && !card.classList.contains('is-expired-locked')) {
      _chatPayosLastPollAt[code] = Date.now();
      checkChatPayosOrderStatus(code, null, { silent: true, isHydration: true });
    }
  });
}

function buildChatPayosCardHtml(rawPayload) {
  const parts = String(rawPayload || '').split('|');
  const orderCode = String(parts[0] || '').trim().toUpperCase();
  const amount = Math.max(0, Number(parts[1] || 0));
  const isDeposit = parts[2] === '1';
  const payableOnDelivery = Math.max(0, Number(parts[3] || 0));
  const checkoutUrl = String(parts[4] || '').trim();
  const bin = String(parts[5] || '970422').trim();
  const accNo = String(parts[6] || '').trim();
  let accName = '';
  try { accName = decodeURIComponent(parts[7] || ''); } catch (_) { accName = parts[7] || ''; }
  const expiresAtMs = Number(parts[8] || 0);
  if (!orderCode) return '';

  const desc = (orderCode.startsWith('MGT') ? orderCode : `MGT ${orderCode}`).replace(/[^a-zA-Z0-9\s-]/g, '').slice(0, 25);
  const qrImgUrl = accNo
    ? `https://img.vietqr.io/image/${encodeURIComponent(bin)}-${encodeURIComponent(accNo)}-compact2.png?amount=${amount}&addInfo=${encodeURIComponent(desc)}&accountName=${encodeURIComponent(accName)}`
    : '';
  const safeCode = escapeHtml(orderCode);
  const safeDomId = safeCode.replace(/[^A-Z0-9_]/g, '_');
  const safeUrl = /^https?:\/\//i.test(checkoutUrl) ? escapeHtml(checkoutUrl) : '';

  const hasExpiry = Number.isFinite(expiresAtMs) && expiresAtMs > 0;
  const remainSec = hasExpiry ? Math.max(0, Math.ceil((expiresAtMs - Date.now()) / 1000)) : 0;
  const isAlreadyExpired = hasExpiry && remainSec <= 0;

  if (hasExpiry && !isAlreadyExpired) {
    ensureChatPayosTimersRunning();
  }

  return `
    <div class="ai-chat-payos-card" data-payos-order="${safeCode}" data-payos-amount="${amount}">
      <div class="payos-card-head">
        <span class="payos-card-badge"><i class="fa-solid fa-bolt"></i> PayOS VietQR 24/7</span>
        <div class="payos-card-head-right">
          ${hasExpiry ? `
            <span class="payos-card-timer ${isAlreadyExpired ? 'is-expired' : (remainSec <= 60 ? 'is-urgent' : '')}" id="chatPayosTimer_${safeDomId}" data-payos-expires="${expiresAtMs}" data-payos-order="${safeCode}" ${isAlreadyExpired ? 'data-payos-done="1"' : ''}>
              <i class="fa-solid ${isAlreadyExpired ? 'fa-hourglass-end' : 'fa-clock'}"></i> ${isAlreadyExpired ? 'Hết hạn 5p' : formatPayosCountdownText(remainSec)}
            </span>
          ` : ''}
          <span class="payos-card-code">#${safeCode}</span>
        </div>
      </div>
      ${qrImgUrl ? `
        <div class="payos-card-qr-wrap">
          <img src="${qrImgUrl}" alt="Mã QR PayOS #${safeCode}" loading="lazy">
        </div>
      ` : ''}
      <div class="payos-card-amounts">
        <div class="payos-amt-row">
          <span>${isDeposit ? 'Cọc 30% qua PayOS:' : 'Thanh toán Full 100%:'}</span>
          <strong>${formatVND(amount)}</strong>
        </div>
        <div class="payos-amt-row is-sub">
          <span>Thanh toán khi nhận xe (COD + Ship):</span>
          <span>${formatVND(payableOnDelivery)}</span>
        </div>
      </div>
      <div class="payos-card-status ${isAlreadyExpired ? 'is-cancelled' : ''}" id="chatPayosStatus_${safeDomId}">
        ${isAlreadyExpired
          ? `<i class="fa-solid fa-hourglass-end"></i> Link PayOS đã hết hạn 5 phút — bấm <strong>Kiểm tra đã duyệt chưa</strong> để xem trạng thái đơn #${safeCode}.`
          : `<i class="fa-regular fa-clock"></i> Mã QR có hiệu lực <strong>5 phút</strong> (quá 5p tự hủy &amp; hoàn kho). Hệ thống tự đối soát &amp; báo ngay khi tiền về!`}
      </div>
      <div class="payos-card-actions">
        ${safeUrl ? `<a ${isAlreadyExpired ? 'aria-disabled="true"' : `href="${safeUrl}" target="_blank" rel="noopener noreferrer"`} class="btn-chat-payos-open ${isAlreadyExpired ? 'is-disabled' : ''}"><i class="fa-solid fa-up-right-from-square"></i> Mở cổng PayOS</a>` : ''}
        <button type="button" class="btn-chat-payos-check" onclick="checkChatPayosOrderStatus('${safeCode}', this)">
          <i class="fa-solid fa-rotate"></i> Kiểm tra đã duyệt chưa
        </button>
      </div>
    </div>
  `;
}

async function checkChatPayosOrderStatus(orderCode, btnEl, opts = {}) {
  const cleanCode = String(orderCode || '').trim().toUpperCase();
  if (!cleanCode) return;
  if (_chatPayosInFlight[cleanCode] && opts.silent) return;
  _chatPayosInFlight[cleanCode] = true;

  const domKey = cleanCode.replace(/[^A-Z0-9_]/g, '_');
  const statusEl = document.getElementById(`chatPayosStatus_${domKey}`);
  const timerEl = document.getElementById(`chatPayosTimer_${domKey}`);
  const cardEl = statusEl ? statusEl.closest('.ai-chat-payos-card') : document.querySelector(`.ai-chat-payos-card[data-payos-order="${cleanCode}"]`);
  const wasAlreadyPaid = Boolean(cardEl && cardEl.classList.contains('is-paid-locked'));
  const wasAlreadyCancelled = Boolean(cardEl && cardEl.classList.contains('is-expired-locked'));

  if (btnEl) {
    btnEl.disabled = true;
    btnEl.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Đang kiểm tra...';
  }
  try {
    const res = await api.get(`/api/orders/check-status/${encodeURIComponent(cleanCode)}`);
    const o = res && res.data ? res.data : null;
    if (o && statusEl) {
      const paySt = String(o.paymentStatus || '').toUpperCase();
      const ordSt = String(o.status || '').toUpperCase();
      if (paySt === 'PAID' || paySt === 'PARTIALLY_PAID' || ['CONFIRMED', 'PREPARING', 'SHIPPING', 'DELIVERED'].includes(ordSt)) {
        statusEl.className = 'payos-card-status is-paid';
        const spxPart = o.trackingCode ? ` (Mã SPX: <strong>${escapeHtml(o.trackingCode)}</strong>)` : '';
        let liveDetail = `Admin đang chuẩn bị đóng gói &amp; lên mã vận đơn SPX${spxPart}.`;
        if (ordSt === 'DELIVERED') liveDetail = `Đơn hàng đã giao thành công${spxPart}!`;
        else if (ordSt === 'SHIPPING') liveDetail = `Đơn hàng đang trên đường giao SPX${spxPart}.`;
        else if (ordSt === 'PREPARING') liveDetail = `Admin đang đóng gói chống sốc 3 lớp${spxPart}.`;
        statusEl.innerHTML = `<i class="fa-solid fa-circle-check"></i> <strong>Đã xác nhận thanh toán (${escapeHtml(ordSt)})!</strong> ${liveDetail}`;
        if (timerEl) {
          timerEl.dataset.payosDone = '1';
          timerEl.classList.remove('is-urgent', 'is-expired');
          timerEl.classList.add('is-paid');
          timerEl.innerHTML = '<i class="fa-solid fa-check"></i> Đã thanh toán';
        }
        lockChatPayosCardVisualState(cardEl, cleanCode, 'PAID');
        if (opts.isHydration) {
          // Historical card already paid before chat opened: lock silently, never pop stale toast or overwrite latest chat suggestions
          markToastedPayosOrder(cleanCode);
        } else if (!wasAlreadyPaid) {
          updateChatSuggestionsForOrderState(cleanCode, 'PAID');
          if (typeof pollChatMessages === 'function') {
            setTimeout(() => pollChatMessages(), 350);
          }
          if (!opts.silent || !hasToastedPayosOrder(cleanCode)) {
            markToastedPayosOrder(cleanCode);
            showToast(`Đơn #${cleanCode} đã thanh toán & tự động duyệt thành công!`, 'success');
          }
        } else if (!opts.silent) {
          showToast(
            o.trackingCode
              ? `Đơn #${cleanCode} đang ở trạng thái ${ordSt} (Mã SPX: ${o.trackingCode})`
              : `Đơn #${cleanCode} hiện đang ở trạng thái ${ordSt}.`,
            'info'
          );
        }
      } else if (ordSt === 'CANCELLED') {
        statusEl.className = 'payos-card-status is-cancelled';
        statusEl.innerHTML = `<i class="fa-solid fa-circle-xmark"></i> Đơn #${escapeHtml(cleanCode)} đã hủy${o.cancelReason ? `: ${escapeHtml(o.cancelReason)}` : ' (quá hạn thanh toán 5 phút)'}.`;
        if (timerEl) {
          timerEl.dataset.payosDone = '1';
          timerEl.classList.remove('is-urgent');
          timerEl.classList.add('is-expired');
          timerEl.innerHTML = '<i class="fa-solid fa-ban"></i> Đã hủy';
        }
        lockChatPayosCardVisualState(cardEl, cleanCode, 'CANCELLED');
        if (!opts.isHydration && !wasAlreadyCancelled) {
          updateChatSuggestionsForOrderState(cleanCode, 'CANCELLED');
          if (typeof pollChatMessages === 'function') {
            setTimeout(() => pollChatMessages(), 350);
          }
        }
      } else {
        if (opts.warnIfUnpaid) {
          const amt = Number(cardEl?.dataset?.payosAmount || o.qrTransferAmount || o.depositAmount || 0);
          showChatPayosExpiringWarningOnce(cleanCode, amt);
        }
        if (!opts.silent) {
          statusEl.innerHTML = `<i class="fa-regular fa-clock"></i> PayOS chưa ghi nhận giao dịch về cho #${escapeHtml(cleanCode)}. Nếu anh/chị vừa chuyển, vui lòng chờ 10–20 giây rồi bấm kiểm tra lại ạ!`;
        }
      }
    }
  } catch (err) {
    if (statusEl && !opts.silent) {
      statusEl.innerHTML = `<i class="fa-solid fa-circle-exclamation"></i> Chưa kiểm tra được trạng thái (${escapeHtml(err.message || 'lỗi mạng')}).`;
    }
  } finally {
    delete _chatPayosInFlight[cleanCode];
    if (btnEl) {
      btnEl.disabled = false;
      const isNowPaid = Boolean(cardEl && cardEl.classList.contains('is-paid-locked'));
      btnEl.innerHTML = isNowPaid
        ? '<i class="fa-solid fa-truck-fast"></i> Cập nhật vận đơn SPX'
        : '<i class="fa-solid fa-rotate"></i> Kiểm tra đã duyệt chưa';
    }
  }
}
window.checkChatPayosOrderStatus = checkChatPayosOrderStatus;

function formatChatText(str) {
  if (!str) return '';

  const formatInline = (rawLine) => {
    let s = escapeHtml(rawLine);
    // Dùng placeholder bảo vệ HTML nút bấm để regex phía sau KHÔNG BAO GIỜ chạy đè tạo 2 kính lúp lồng nhau!
    const tokens = [];
    const stash = (html) => {
      const idx = tokens.length;
      tokens.push(html);
      return `\u0000CTOK${idx}\u0000`;
    };

    // Gỡ dấu backtick thừa bọc quanh [SKU] (VD `[MGT01052]`) để luôn render thành nút bấm xem nhanh đồng nhất
    s = s.replace(/`(\[[A-Z0-9][A-Z0-9\-_]{1,22}\])`/gi, '$1');
    // Inline code `...`
    s = s.replace(/`([^`\n]+)`/g, (_, code) => stash(`<code class="chat-inline-code">${code}</code>`));
    // Markdown link [label](https://...) — render gọn đẹp, tránh hiện URL thô trong bong bóng chat
    s = s.replace(/\[([^\]\n]+)\]\((https?:\/\/[^\s)]+)\)/g, (_, label, url) => {
      const safeHref = String(url).replace(/&amp;/g, '&').replace(/"/g, '&quot;');
      return stash(`<a href="${safeHref}" target="_blank" rel="noopener noreferrer" class="chat-md-link">${label} <i class="fa-solid fa-up-right-from-square" style="font-size:10px;"></i></a>`);
    });
    // Bold **...**
    s = s.replace(/\*\*([^\n*](?:[^\n]*?[^\n*])?)\*\*/g, '<strong>$1</strong>');
    // Italic *...* (tránh khớp dấu * đơn lẻ hoặc phép nhân)
    s = s.replace(/(^|[\s(\[«"'])\*([^\s*](?:[^*\n]*?[^\s*])?)\*(?=[\s).,!?:;\]»"']|$)/g, '$1<em>$2</em>');

    // ƯU TIÊN 1: Nhận diện Mã Đơn Hàng (#MGT-20..., #ORD-..., #DH-...) thành nút bấm mở Modal Đơn hàng
    s = s.replace(/#(MGT[\-_ ]*20\d{6}[\-_ ]*[A-Z0-9]{2,10}|(?:ORD|DH)[\-_][A-Z0-9\-]{4,20})\b/gi, (_, ordCode) => {
      const cleanOrd = ordCode.toUpperCase().replace(/\s+/g, '-');
      return stash(`<button type="button" class="ai-chat-order-link" onclick="openOrderFromChat('${cleanOrd}')" title="Bấm để mở xem đơn hàng #${cleanOrd}"><i class="fa-solid fa-box"></i> #${cleanOrd}</button>`);
    });

    // ƯU TIÊN 2: Biến mã SKU dạng [MGT00550], [PR640325]... thành nút bấm mở xem nhanh xe (stashed -> không bị regex #SKU đè!)
    s = s.replace(/\[([A-Z0-9][A-Z0-9\-_]{1,22})\]/g, (full, sku) => {
      const up = String(sku).toUpperCase();
      if (up === 'SKU' || up === 'ESCALATE') return full;
      return stash(`<button type="button" class="chat-sku-link" onclick="openQuickViewBySku('${up}')" title="Bấm để xem chi tiết mẫu xe ${up}"><i class="fa-solid fa-magnifying-glass"></i> #${up}</button>`);
    });

    // ƯU TIÊN 3: Biến mã SKU dạng #MGT00550 đứng độc lập thành nút bấm (chỉ khớp text thuần, không khớp trong nút đã stash)
    s = s.replace(/#((?:MGT|MG|PR|KH|POP|INNO|TW)[A-Z0-9\-_]+)/g, (_, sku) => {
      const up = String(sku).toUpperCase();
      return stash(`<button type="button" class="chat-sku-link" onclick="openQuickViewBySku('${up}')" title="Bấm để xem chi tiết mẫu xe ${up}"><i class="fa-solid fa-magnifying-glass"></i> #${up}</button>`);
    });

    return s.replace(/\u0000CTOK(\d+)\u0000/g, (_, idx) => tokens[Number(idx)] || '');
  };

  const lines = String(str).replace(/\r\n/g, '\n').split('\n');
  const out = [];
  let prevWasBlock = false;

  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i];
    const trimmed = raw.trim();

    if (!trimmed) {
      if (out.length > 0 && !out[out.length - 1].includes('chat-md-gap')) {
        out.push('<div class="chat-md-gap"></div>');
      }
      prevWasBlock = true;
      continue;
    }

    const payosMatch = trimmed.match(/^\[PAYOS_CARD:(.+)\]$/);
    if (payosMatch) {
      const cardHtml = buildChatPayosCardHtml(payosMatch[1]);
      if (cardHtml) {
        out.push(cardHtml);
        prevWasBlock = true;
      }
      continue;
    }

    const bulletMatch = trimmed.match(/^(?:[-•*]|\u2022)\s+(.+)$/);
    if (bulletMatch) {
      out.push(`<div class="chat-md-li"><span class="chat-md-dot"></span><span class="chat-md-li-body">${formatInline(bulletMatch[1])}</span></div>`);
      prevWasBlock = true;
      continue;
    }

    const numMatch = trimmed.match(/^(\d{1,2})\.\s+(.+)$/);
    if (numMatch) {
      out.push(`<div class="chat-md-li is-num"><span class="chat-md-num">${numMatch[1]}.</span><span class="chat-md-li-body">${formatInline(numMatch[2])}</span></div>`);
      prevWasBlock = true;
      continue;
    }

    const headingMatch = trimmed.match(/^#{1,3}\s+(.+)$/);
    if (headingMatch) {
      out.push(`<div class="chat-md-heading">${formatInline(headingMatch[1])}</div>`);
      prevWasBlock = true;
      continue;
    }

    if (out.length > 0 && !prevWasBlock) {
      out.push('<br>');
    }
    out.push(`<span class="chat-md-line">${formatInline(raw)}</span>`);
    prevWasBlock = false;
  }

  return out.join('');
}

function renderChatMessageBubble(senderType, senderName, text, timeStr, msgMeta = null) {
  if (senderType === 'system') {
    const sep = document.createElement('div');
    sep.className = 'chat-bubble-row chat-system-divider';
    if (msgMeta && msgMeta.id) sep.dataset.msgId = String(msgMeta.id);
    sep.innerHTML = `<span><i class="fa-solid fa-code-merge"></i> ${escapeHtml(text || '')}</span>`;
    return sep;
  }
  const isUser = senderType === 'user';
  const isAdmin = senderType === 'admin';
  const isBot = !isUser && !isAdmin;

  const rowClass = isUser ? 'user-msg' : (isAdmin ? 'admin-msg' : 'bot-msg');
  const tagClass = isUser ? 'user' : (isAdmin ? 'admin' : 'bot');
  const tagIcon = isUser ? 'fa-user' : (isAdmin ? 'fa-user-shield' : 'fa-wand-magic-sparkles');
  const defaultName = isUser ? 'Bạn' : (isAdmin ? 'Admin Showroom' : 'Bé Bot AI Săn Xe');

  const div = document.createElement('div');
  div.className = `chat-bubble-row ${rowClass}`;
  if (msgMeta && msgMeta.id) {
    div.dataset.msgId = String(msgMeta.id);
  }

  let quoteHtml = '';
  if (isAdmin && msgMeta && msgMeta.reply_to_preview) {
    quoteHtml = `
      <div class="chat-reply-quote">
        <span class="quote-label"><i class="fa-solid fa-reply"></i> Phản hồi câu hỏi của bạn:</span>
        <span class="quote-text">«${escapeHtml(msgMeta.reply_to_preview)}»</span>
      </div>
    `;
  }

  let escBadgeHtml = '';
  if (isUser && msgMeta && msgMeta.needs_admin_reply) {
    const resolved = Boolean(msgMeta.escalation_resolved);
    escBadgeHtml = `
      <span class="chat-user-esc-tag ${resolved ? 'resolved' : ''}" data-esc-badge="1">
        <i class="fa-solid ${resolved ? 'fa-circle-check' : 'fa-paper-plane'}"></i>
        ${resolved ? 'Admin đã phản hồi câu hỏi này' : 'Đã báo lên Admin chờ giải đáp'}
      </span>
    `;
  }

  div.innerHTML = `
    <span class="chat-sender-tag ${tagClass}"><i class="fa-solid ${tagIcon}"></i> ${escapeHtml(senderName || defaultName)}</span>
    <div class="chat-bubble">${quoteHtml}${formatChatText(text)}</div>
    ${escBadgeHtml}
    <span class="chat-bubble-time">${escapeHtml(timeStr || 'Vừa xong')}</span>
  `;

  // Nhúng trực tiếp Thẻ sản phẩm Mini-Card vào bên trong .chat-bubble-row.bot-msg để KHÔNG BAO GIỜ bị mất thẻ!
  if (isBot && !(msgMeta && msgMeta.is_escalation)) {
    const liveCards = (msgMeta && Array.isArray(msgMeta.recommended_products) && msgMeta.recommended_products.length > 0)
      ? msgMeta.recommended_products.slice(0, 4)
      : ((msgMeta && Array.isArray(msgMeta.matchedProductCards) && msgMeta.matchedProductCards.length > 0)
          ? msgMeta.matchedProductCards.slice(0, 4)
          : []);
    if (liveCards.length > 0) {
      mergeServerProductCardsIntoCatalog(liveCards);
    }
    const candidateSkus = liveCards.length > 0
      ? liveCards.map(c => c.sku || c.Sku).filter(Boolean)
      : ((msgMeta && Array.isArray(msgMeta.matchedProducts) && msgMeta.matchedProducts.length > 0)
          ? msgMeta.matchedProducts.slice(0, 4)
          : extractSkusFromChatText(text).slice(0, 4));

    if (candidateSkus.length > 0) {
      div.dataset.cardSkus = candidateSkus.map(s => String(s).toUpperCase()).join(',');
      const cardsEl = renderChatProductCards(candidateSkus, liveCards);
      if (cardsEl) {
        div.classList.add('has-product-cards');
        const timeNode = div.querySelector('.chat-bubble-time');
        if (timeNode) div.insertBefore(cardsEl, timeNode);
        else div.appendChild(cardsEl);
      }
    }
  }

  return div;
}

function syncUserEscalationBadgeInDom(msgObj) {
  if (!msgObj || !msgObj.id || msgObj.sender_type !== 'user') return;
  const box = document.getElementById('aiChatMessages');
  if (!box) return;
  const row = box.querySelector(`.chat-bubble-row[data-msg-id="${msgObj.id}"]`);
  if (!row) return;

  let badge = row.querySelector('[data-esc-badge="1"]');
  if (msgObj.needs_admin_reply) {
    const resolved = Boolean(msgObj.escalation_resolved);
    if (!badge) {
      badge = document.createElement('span');
      badge.dataset.escBadge = '1';
      const timeEl = row.querySelector('.chat-bubble-time');
      if (timeEl) row.insertBefore(badge, timeEl);
      else row.appendChild(badge);
    }
    badge.className = `chat-user-esc-tag ${resolved ? 'resolved' : ''}`;
    badge.innerHTML = `<i class="fa-solid ${resolved ? 'fa-circle-check' : 'fa-paper-plane'}"></i> ${resolved ? 'Admin đã phản hồi câu hỏi này' : 'Đã báo lên Admin chờ giải đáp'}`;
  }
}

function scrollChatToBottom() {
  const box = document.getElementById('aiChatMessages');
  if (box) {
    box.scrollTop = box.scrollHeight;
  }
}

function scrollChatSmartForRow(rowEl) {
  const box = document.getElementById('aiChatMessages');
  if (!box) return;
  if (!rowEl) {
    box.scrollTop = box.scrollHeight;
    return;
  }
  requestAnimationFrame(() => {
    const rowHeight = rowEl.offsetHeight || 0;
    const viewHeight = box.clientHeight || 400;
    // Nếu phản hồi của Bé Bot kèm 2-3 thẻ xe cao gần hết khung nhìn -> cuộn tới đầu câu trả lời để khách đọc được cả lời tư vấn lẫn thẻ xe!
    if (rowHeight > viewHeight * 0.72) {
      box.scrollTop = Math.max(0, rowEl.offsetTop - 10);
    } else {
      box.scrollTop = box.scrollHeight;
    }
  });
}

function syncResolvedEscalationIdsInDom(resolvedIds) {
  if (!Array.isArray(resolvedIds) || resolvedIds.length === 0) return;
  const box = document.getElementById('aiChatMessages');
  if (!box) return;
  resolvedIds.forEach(rid => {
    const row = box.querySelector(`.chat-bubble-row[data-msg-id="${rid}"]`);
    if (!row) return;
    const badge = row.querySelector('[data-esc-badge="1"]');
    if (badge && !badge.classList.contains('resolved')) {
      badge.className = 'chat-user-esc-tag resolved';
      badge.innerHTML = '<i class="fa-solid fa-circle-check"></i> Admin đã phản hồi câu hỏi này';
    }
  });
}

function insertChatBubbleOrdered(box, mid, bubbleEl) {
  if (!mid) {
    box.appendChild(bubbleEl);
    return;
  }
  const existingRows = box.querySelectorAll('.chat-bubble-row[data-msg-id]');
  for (let i = 0; i < existingRows.length; i++) {
    const rowId = Number(existingRows[i].dataset.msgId || 0);
    if (rowId > mid) {
      box.insertBefore(bubbleEl, existingRows[i]);
      return;
    }
  }
  box.appendChild(bubbleEl);
}

async function loadChatHistory(forceReload = false) {
  if (isSendingChatMsg) return;
  const sessionId = getChatSessionId();
  if (!forceReload && hasLoadedChatHistory && activeRenderedSessionId === sessionId) {
    return;
  }
  const myGen = ++chatHistoryLoadGen;

  try {
    const guestSessionId = getPendingGuestChatSessionId();
    const queryParams = { sessionId, sinceId: 0 };
    if (guestSessionId) queryParams.guestSessionId = guestSessionId;
    const res = await api.get('/api/chat/messages', queryParams);
    if (guestSessionId && res && res.success !== false) {
      if (res.data?.pendingGuestMerge) {
        renderChatGuestMergeBanner(res.data.pendingGuestMerge);
      } else if (res.data?.clearGuestSession || !res.data?.pendingGuestMerge) {
        clearPendingGuestChatSessionId();
        renderChatGuestMergeBanner(null);
      }
    } else if (!guestSessionId) {
      renderChatGuestMergeBanner(null);
    }
    // Chốt chặn Race Condition: nếu trong lúc đang tải lịch sử mà khách vừa bấm gửi câu hỏi mới (VD: "Xe đua F1") -> hủy ghi đè ngay để bảo vệ thẻ sản phẩm vừa hiện!
    if (myGen !== chatHistoryLoadGen || isSendingChatMsg || getChatSessionId() !== sessionId) {
      return;
    }

    if (res && res.data) {
      const { conversation, messages, resolvedIds, catalogSig } = res.data;
      handleChatCatalogSignature(catalogSig);

      const box = document.getElementById('aiChatMessages');
      if (!box) return;

      activeRenderedSessionId = sessionId;
      hasLoadedChatHistory = true;

      if (conversation) {
        updateChatStatusUI(conversation.status, conversation.pending_admin_count);
      } else {
        updateChatStatusUI('bot_active', 0);
      }

      if (Array.isArray(messages) && messages.length > 0) {
        const recentActionNotifs = Array.from(box.querySelectorAll('.ai-chat-action-confirmed'));
        box.innerHTML = '';
        renderedChatMsgIds.clear();
        lastSyncedChatMsgId = 0;

        messages.forEach(m => {
          const mid = Number(m.id || 0);
          if (mid && renderedChatMsgIds.has(mid)) return;
          if (mid) {
            renderedChatMsgIds.add(mid);
            if (mid > lastSyncedChatMsgId) lastSyncedChatMsgId = mid;
          }
          const time = m.created_at ? new Date(m.created_at).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }) : 'Vừa xong';
          box.appendChild(renderChatMessageBubble(m.sender_type, m.sender_name, m.message, time, m));
        });

        const latestMsg = messages[messages.length - 1];
        const latestReplies = latestMsg && (latestMsg.suggested_replies || latestMsg.suggestions);
        if (latestMsg && latestMsg.sender_type === 'bot' && Array.isArray(latestReplies) && latestReplies.length > 0) {
          const suggEl = renderChatSuggestions(latestReplies);
          if (suggEl) box.appendChild(suggEl);
        }

        recentActionNotifs.forEach(n => box.appendChild(n));
        syncResolvedEscalationIdsInDom(resolvedIds);
        syncLatestChatPayosCardsOnce();
        scrollChatToBottom();
      }
    }
  } catch (err) {
    console.warn('[CHAT] Lỗi tải lịch sử chat:', err.message);
  }
}

async function pollChatMessages() {
  if (!isChatOpen || isSendingChatMsg || isChatPollInFlight || document.hidden) return;
  const sessionId = getChatSessionId();
  isChatPollInFlight = true;
  try {
    const res = await api.get('/api/chat/messages', {
      sessionId,
      sinceId: lastSyncedChatMsgId
    });
    if (res && res.data && !isSendingChatMsg && getChatSessionId() === sessionId) {
      const d = res.data;
      handleChatCatalogSignature(d.catalogSig);
      syncResolvedEscalationIdsInDom(d.resolvedIds);

      if (d.unchanged) {
        if (d.status) {
          updateChatStatusUI(d.status, d.pendingAdminCount);
        }
        return;
      }

      if (d.conversation) {
        updateChatStatusUI(d.conversation.status, d.conversation.pending_admin_count);
      }

      const messages = d.messages;
      if (Array.isArray(messages) && messages.length > 0) {
        const box = document.getElementById('aiChatMessages');
        if (!box) return;

        let lastAppendedRow = null;
        let latestBotMeta = null;
        messages.forEach(m => {
          const mid = Number(m.id || 0);
          if (!mid) return;
          if (mid > lastSyncedChatMsgId) lastSyncedChatMsgId = mid;
          if (renderedChatMsgIds.has(mid) || box.querySelector(`.chat-bubble-row[data-msg-id="${mid}"]`)) {
            renderedChatMsgIds.add(mid);
            syncUserEscalationBadgeInDom(m);
            return;
          }
          renderedChatMsgIds.add(mid);
          const time = m.created_at ? new Date(m.created_at).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }) : 'Vừa xong';
          const bubbleEl = renderChatMessageBubble(m.sender_type, m.sender_name, m.message, time, m);
          insertChatBubbleOrdered(box, mid, bubbleEl);
          lastAppendedRow = bubbleEl;
          latestBotMeta = m;
        });

        if (lastAppendedRow && latestBotMeta && latestBotMeta.sender_type === 'bot') {
          const pollReplies = latestBotMeta.suggested_replies || latestBotMeta.suggestions;
          if (Array.isArray(pollReplies) && pollReplies.length > 0) {
            box.querySelectorAll('.ai-chat-inline-suggestions').forEach(el => el.remove());
            const suggEl = renderChatSuggestions(pollReplies);
            if (suggEl) box.appendChild(suggEl);
          }
        }

        if (lastAppendedRow) {
          lastChatActivityAt = Date.now();
          scrollChatSmartForRow(lastAppendedRow);
        }
      }
    }
  } catch (_) {
  } finally {
    isChatPollInFlight = false;
  }
}

function updateChatStatusUI(status, pendingCount = 0) {
  currentChatConvStatus = status || 'bot';
  const textEl = document.getElementById('aiChatStatusText');
  const bannerEl = document.getElementById('aiChatEscalatedBanner');
  const bannerTextEl = document.getElementById('aiChatBannerText');
  const bannerIconEl = document.getElementById('aiChatBannerIcon');
  const bannerBtnLbl = document.getElementById('btnResumeBotBannerLabel');
  const btnEsc = document.getElementById('btnEscalateHuman');
  if (!textEl) return;

  const pCnt = Number(pendingCount || 0);

  if (status === 'waiting_admin') {
    textEl.innerHTML = `<span class="ai-chat-status-dot" style="background:#f59e0b;box-shadow:0 0 8px rgba(245,158,11,0.6);"></span> Đang chờ Admin phản hồi${pCnt > 0 ? ` (${pCnt})` : ''}`;
    textEl.style.color = '#d97706';
    if (bannerEl) {
      bannerEl.classList.add('show');
      bannerEl.classList.remove('is-admin-joined');
    }
    if (bannerIconEl) bannerIconEl.className = 'fa-solid fa-clock';
    if (bannerTextEl) {
      bannerTextEl.innerHTML = `Đang chờ <strong>Admin Thịnh &amp; Nam</strong> phản hồi — cần <strong>Bé Bot AI</strong> tư vấn ngay bấm nút bên cạnh nhé!`;
    }
    if (bannerBtnLbl) bannerBtnLbl.textContent = 'Gọi Bé Bot AI';
    if (btnEsc) btnEsc.style.display = 'none';
  } else if (status === 'admin_joined') {
    textEl.innerHTML = '<span class="ai-chat-status-dot" style="background:#059669;box-shadow:0 0 8px rgba(16,185,129,0.6);"></span> Admin Showroom đang hỗ trợ trực tiếp';
    textEl.style.color = '#059669';
    if (bannerEl) {
      bannerEl.classList.add('show', 'is-admin-joined');
    }
    if (bannerIconEl) bannerIconEl.className = 'fa-solid fa-headset';
    if (bannerTextEl) {
      bannerTextEl.innerHTML = `Đang chat trực tiếp với <strong>Admin Showroom</strong> (Bé Bot tạm nhường).`;
    }
    if (bannerBtnLbl) bannerBtnLbl.textContent = 'Về Bé Bot AI';
    if (btnEsc) btnEsc.style.display = 'none';
  } else {
    textEl.innerHTML = '<span class="ai-chat-status-dot"></span> Bé Bot AI 1:64 • Trực tuyến 24/7';
    textEl.style.color = '#059669';
    if (bannerEl) {
      bannerEl.classList.remove('show', 'is-admin-joined');
    }
    if (btnEsc) btnEsc.style.display = 'none';
  }
}

async function handleSendChatMessage(e) {
  if (e && e.preventDefault) e.preventDefault();
  if (isSendingChatMsg) return; // Chặn tuyệt đối gửi đúp khi nhấn Enter / Click liên tiếp

  const input = document.getElementById('aiChatInput');
  const box = document.getElementById('aiChatMessages');
  const sendBtn = document.getElementById('aiChatSendBtn');
  if (!input || !box) return;

  const text = input.value.trim();
  if (!text) return;

  // Vô hiệu hóa mọi request loadChatHistory cũ đang bay lơ lửng trên mạng để KHÔNG BAO GIỜ xóa nhầm tin nhắn & thẻ xe mới!
  chatHistoryLoadGen++;
  hasLoadedChatHistory = true;
  lastChatActivityAt = Date.now();
  isSendingChatMsg = true;
  input.value = '';
  if (sendBtn) sendBtn.disabled = true;

  const sessionId = getChatSessionId();
  activeRenderedSessionId = sessionId;

  const authUser = isCustomerAuthenticated()
    ? ((api && api.getCurrentUser) ? api.getCurrentUser() : currentUser)
    : null;
  const customerName = authUser ? (authUser.fullName || authUser.FullName || 'Khách hàng') : 'Khách vãng lai';
  const customerEmail = authUser ? (authUser.email || authUser.Email || '') : '';
  const customerPhone = authUser ? (authUser.phone || authUser.Phone || '') : '';

  // Dọn các hàng gợi ý câu hỏi cũ phía dưới để giao diện gọn sạch không bị chồng chéo nhiều tầng
  box.querySelectorAll('.ai-chat-inline-suggestions').forEach(el => el.remove());

  // 1. Hiển thị ngay bong bóng người dùng (gắn cờ tạm để sau khi API trả về sẽ gán ID thật chống trùng lặp 100%)
  const optimisticUserRow = renderChatMessageBubble('user', customerName, text, 'Vừa xong');
  optimisticUserRow.dataset.tempMsg = '1';
  box.appendChild(optimisticUserRow);
  scrollChatToBottom();

  // 2. Hiển thị trạng thái đang soạn tin (Typing Indicator)
  const existingTyping = document.getElementById('aiTypingIndicator');
  if (existingTyping) existingTyping.remove();

  const typingEl = document.createElement('div');
  typingEl.className = 'ai-typing-indicator';
  typingEl.id = 'aiTypingIndicator';
  typingEl.innerHTML = `
    <span class="ai-typing-dots">
      <span class="ai-typing-dot"></span>
      <span class="ai-typing-dot"></span>
      <span class="ai-typing-dot"></span>
    </span>
    <span class="ai-typing-label">${escapeHtml(getSmartChatTypingLabel(text))}</span>
  `;
  box.appendChild(typingEl);
  scrollChatToBottom();

  try {
    const guestSessionId = getPendingGuestChatSessionId();
    const qvModal = document.getElementById('quickViewModal');
    const isQvOpen = Boolean(qvModal && (qvModal.classList.contains('active') || qvModal.style.display === 'flex' || qvModal.style.display === 'block'));
    const activeProductSku = isQvOpen ? String(window.__lastViewedProductSku || '').trim() : '';
    const cartItemsPayload = Array.isArray(cart)
      ? cart.slice(0, 10).map(ci => {
          const pMatch = (allProducts || []).find(p => Number(p.ProductId || p.id) === Number(ci.productId || ci.id));
          return {
            sku: String(ci.sku || pMatch?.Sku || pMatch?.sku || '').trim(),
            productId: Number(ci.productId || ci.id || 0) || null,
            name: String(ci.name || pMatch?.Name || pMatch?.name || '').slice(0, 80),
            packaging: String(ci.packType || ci.packagingOption || 'box').toLowerCase() === 'card' ? 'card' : 'box',
            quantity: Math.max(1, parseInt(ci.quantity, 10) || 1)
          };
        }).filter(ci => ci.sku || ci.productId)
      : [];

    const res = await api.post('/api/chat/message', {
      sessionId,
      ...(guestSessionId ? { guestSessionId } : {}),
      ...(activeProductSku ? { activeProductSku } : {}),
      ...(cartItemsPayload.length ? { cartItems: cartItemsPayload } : {}),
      message: text,
      customerName,
      customerEmail,
      customerPhone
    });
    if (guestSessionId && res && res.success !== false) {
      if (res.data?.pendingGuestMerge) {
        renderChatGuestMergeBanner(res.data.pendingGuestMerge);
      } else if (res.data?.clearGuestSession) {
        clearPendingGuestChatSessionId();
        renderChatGuestMergeBanner(null);
      }
    }

    const indicator = document.getElementById('aiTypingIndicator');
    if (indicator) indicator.remove();

    if (res && res.data) {
      handleChatCatalogSignature(res.data.catalogSig);

      const savedUser = res.data.userMessage;
      const savedBot = res.data.botMessage;

      // Đồng bộ ID thật cho tin nhắn khách vừa gửi (dùng Math.max chuẩn xác kể cả khi SERIAL nhảy cách giữa nhiều khách)
      if (savedUser && savedUser.id) {
        const uid = Number(savedUser.id);
        if (res.data.deduplicated && renderedChatMsgIds.has(uid)) {
          optimisticUserRow.remove();
        } else {
          optimisticUserRow.dataset.msgId = String(uid);
          delete optimisticUserRow.dataset.tempMsg;
          renderedChatMsgIds.add(uid);
          syncUserEscalationBadgeInDom(savedUser);
        }
        if (uid > lastSyncedChatMsgId) {
          lastSyncedChatMsgId = uid;
        }
      }

      let botRowEl = null;
      if (savedBot && savedBot.id) {
        const bid = Number(savedBot.id);
        if (!renderedChatMsgIds.has(bid) && !box.querySelector(`.chat-bubble-row[data-msg-id="${bid}"]`)) {
          renderedChatMsgIds.add(bid);
          const recCards = (Array.isArray(res.data.recommended_products) && res.data.recommended_products.length > 0)
            ? res.data.recommended_products.slice(0, 4)
            : (Array.isArray(savedBot.recommended_products) && savedBot.recommended_products.length > 0
                ? savedBot.recommended_products.slice(0, 4)
                : (res.data.matchedProductCards || savedBot.matchedProductCards || []).slice(0, 4));
          const botMeta = Object.assign({}, savedBot, {
            matchedProducts: res.data.matchedProducts || savedBot.matchedProducts || [],
            matchedProductCards: recCards,
            recommended_products: recCards
          });
          botRowEl = renderChatMessageBubble('bot', 'Bé Bot AI Săn Xe', savedBot.message, 'Vừa xong', botMeta);
          box.appendChild(botRowEl);

          // Gợi ý câu hỏi tiếp theo gọn đẹp dưới tin nhắn (2–3 chips)
          const suggestedReplies = (Array.isArray(res.data.suggested_replies) && res.data.suggested_replies.length > 0)
            ? res.data.suggested_replies
            : (Array.isArray(res.data.suggestions) ? res.data.suggestions : (savedBot.suggested_replies || savedBot.suggestions || []));
          if (Array.isArray(suggestedReplies) && suggestedReplies.length > 0) {
            const suggEl = renderChatSuggestions(suggestedReplies);
            if (suggEl) box.appendChild(suggEl);
          }
        }
        if (bid > lastSyncedChatMsgId) {
          lastSyncedChatMsgId = bid;
        }
      }

      if (res.data.status) {
        updateChatStatusUI(res.data.status, res.data.pendingAdminCount);
      }

      // Phát tín hiệu Real-time sang Tab Admin nếu có mở song song
      if (api && typeof api.emitRealtimeSync === 'function') {
        api.emitRealtimeSync(res.data.isEscalated ? 'CHAT_ESCALATED' : 'CHAT_NEW_MESSAGE', {
          conversationId: res.data.conversationId,
          customerName,
          question: text,
          isEscalated: Boolean(res.data.isEscalated)
        });
      }

      if (botRowEl) {
        scrollChatSmartForRow(botRowEl);
      } else {
        scrollChatToBottom();
      }
    }
  } catch (err) {
    const indicator = document.getElementById('aiTypingIndicator');
    if (indicator) indicator.remove();
    box.appendChild(renderChatMessageBubble('bot', 'Bé Bot AI Săn Xe', 'Dạ kết nối máy chủ tạm gián đoạn, anh/chị vui lòng thử gửi lại hoặc nhắn Zalo trực tiếp: **0981.903.400** nhé!', 'Vừa xong'));
    scrollChatToBottom();
  } finally {
    isSendingChatMsg = false;
    if (sendBtn) sendBtn.disabled = false;
    if (window.innerWidth > 768) {
      input.focus();
    }
  }
}
window.handleSendChatMessage = handleSendChatMessage;

function renderChatProductCards(skuList, liveCardsOverride = null) {
  if (!Array.isArray(skuList) || skuList.length === 0) return null;

  if (Array.isArray(liveCardsOverride) && liveCardsOverride.length > 0) {
    mergeServerProductCardsIntoCatalog(liveCardsOverride);
  }

  // CHỈ tra cứu trên danh sách sản phẩm ĐANG HOẠT ĐỘNG thực tế (allProducts), tuyệt đối không lấy xe đã bị Admin xóa từ FALLBACK_PRODUCTS!
  const sourceList = (Array.isArray(allProducts) && allProducts.length > 0)
    ? allProducts
    : (typeof FALLBACK_PRODUCTS !== 'undefined' ? FALLBACK_PRODUCTS : []);

  const matchedProds = [];
  const seenSkus = new Set();
  skuList.forEach(skuOrObj => {
    const rawSku = (skuOrObj && typeof skuOrObj === 'object') ? (skuOrObj.sku || skuOrObj.Sku) : skuOrObj;
    const cleanSku = String(rawSku || '').replace(/^[#\[|\]]+/g, '').trim().toUpperCase();
    if (!cleanSku || seenSkus.has(cleanSku)) return;
    const found = sourceList.find(p => String(p.Sku || p.sku || '').toUpperCase() === cleanSku);
    if (found) {
      seenSkus.add(cleanSku);
      matchedProds.push(found);
    }
  });

  if (matchedProds.length === 0) return null;

  const wrap = document.createElement('div');
  wrap.className = 'ai-chat-product-cards-wrap';

  matchedProds.slice(0, 4).forEach(p => {
    const card = document.createElement('div');
    card.className = 'ai-chat-mini-card';
    const pId = p.ProductId || p.id;
    const pSku = p.Sku || p.sku || 'MGT';
    card.dataset.productId = String(pId);
    card.dataset.sku = String(pSku).toUpperCase();

    const pricing = (typeof getProductBoxCardPricing === 'function')
      ? getProductBoxCardPricing(p)
      : {
          packagingType: p.PackagingType || p.packagingType || 'both',
          hasDiscount: Number(p.DiscountPercent ?? p.discountPercent ?? 0) > 0,
          discountPercent: Number(p.DiscountPercent ?? p.discountPercent ?? 0),
          finalPriceBox: Number(p.PriceBox ?? p.priceBox ?? p.Price ?? p.price ?? 0),
          finalPriceCard: Number(p.PriceCard ?? p.priceCard ?? p.Price ?? p.price ?? 0),
          isBoxAvailable: true,
          isCardAvailable: true
        };
    const isPre = String(p.Status || p.status || '').toLowerCase() === 'pre_order';
    const isSoldOut = String(p.Status || p.status || '').toLowerCase() === 'sold_out' || (!isPre && !pricing.isBoxAvailable && !pricing.isCardAvailable);
    const badgeText = isSoldOut
      ? 'Hết hàng'
      : (pricing.hasDiscount ? `-${pricing.discountPercent}%` : (isPre ? 'Pre-Order' : 'Có sẵn'));
    const badgeClass = isSoldOut
      ? 'sold-out'
      : (pricing.hasDiscount ? 'on-sale' : (isPre ? 'pre-order' : 'in-stock'));

    const rawImg = (typeof getProductGalleryImages === 'function')
      ? getProductGalleryImages(p)[0]
      : (p.ImageUrl || p.imageUrl || p.thumbnailimage || p.image || 'image/logo_minigt.png');
    const img = (typeof resolveStorefrontImageUrl === 'function') ? resolveStorefrontImageUrl(rawImg) : rawImg;
    const pName = p.Name || p.name || 'MINI GT 1:64';
    const fmt = (typeof formatVND === 'function')
      ? formatVND
      : (n => new Intl.NumberFormat('vi-VN').format(Math.round(Number(n) || 0)) + 'đ');

    const defaultPack = pricing.isBoxAvailable ? 'box' : (pricing.isCardAvailable ? 'card' : 'box');
    const origPrice = defaultPack === 'card' ? pricing.priceCard : pricing.priceBox;
    const finalPrice = defaultPack === 'card' ? pricing.finalPriceCard : pricing.finalPriceBox;

    const priceHtml = [];
    if (pricing.packagingType !== 'card_only') {
      const boxDisc = pricing.hasDiscount && pricing.priceBox > pricing.finalPriceBox
        ? `<del class="ai-mini-price-old">${fmt(pricing.priceBox)}</del>`
        : '';
      priceHtml.push(`<span>Box: <strong>${fmt(pricing.finalPriceBox)}</strong>${boxDisc}</span>`);
    }
    if (pricing.packagingType !== 'box_only' && pricing.finalPriceCard > 0) {
      const cardDisc = pricing.hasDiscount && pricing.priceCard > pricing.finalPriceCard && pricing.packagingType === 'card_only'
        ? `<del class="ai-mini-price-old">${fmt(pricing.priceCard)}</del>`
        : '';
      priceHtml.push(`<span>Card: <strong>${fmt(pricing.finalPriceCard)}</strong>${cardDisc}</span>`);
    }
    if (priceHtml.length === 0 && finalPrice > 0) {
      priceHtml.push(`<span>Giá: <strong>${fmt(finalPrice)}</strong>${origPrice > finalPrice ? `<del class="ai-mini-price-old">${fmt(origPrice)}</del>` : ''}</span>`);
    }

    card.innerHTML = `
      <div class="ai-mini-card-thumb" onclick="openQuickView(${pId})" style="cursor:pointer;" title="Bấm xem ảnh xe">
        <img src="${escapeHtml(img)}" alt="${escapeHtml(pName)}" loading="lazy" decoding="async" onerror="this.onerror=null;this.src='image/logo_minigt.png'">
        <span class="ai-mini-card-badge ${badgeClass}">${badgeText}</span>
      </div>
      <div class="ai-mini-card-info">
        <div class="ai-mini-card-sku">#${escapeHtml(pSku)} • 1:64</div>
        <div class="ai-mini-card-name" title="${escapeHtml(pName)}" onclick="openQuickView(${pId})" style="cursor:pointer;">${escapeHtml(pName)}</div>
        <div class="ai-mini-card-prices">
          ${priceHtml.join('')}
        </div>
        <div class="ai-mini-card-actions">
          <button type="button" class="btn-card-quickview" onclick="openQuickView(${pId})" title="Xem chi tiết &amp; ảnh sắc nét">
            <i class="fa-solid fa-eye"></i> Xem xe
          </button>
          ${!isSoldOut ? `
            <button type="button" class="btn-card-addcart" onclick="aiChatQuickAddToCart(${pId}, '${defaultPack}')" title="Thêm vào giỏ hàng (${defaultPack === 'card' ? 'Bản Card' : 'Bản Box'})">
              <i class="fa-solid fa-cart-plus"></i> + Giỏ hàng
            </button>
          ` : '<span class="ai-mini-soldout-label">Tạm hết</span>'}
        </div>
      </div>
    `;
    wrap.appendChild(card);
  });

  return wrap;
}

function refreshRenderedChatProductCards() {
  const box = document.getElementById('aiChatMessages');
  if (!box) return;

  const botRows = box.querySelectorAll('.chat-bubble-row.bot-msg[data-card-skus]');
  botRows.forEach(row => {
    const rawSkus = String(row.dataset.cardSkus || '').split(',').map(s => s.trim()).filter(Boolean);
    const oldWrap = row.querySelector('.ai-chat-product-cards-wrap');
    if (rawSkus.length === 0) {
      if (oldWrap) oldWrap.remove();
      row.classList.remove('has-product-cards');
      return;
    }

    const freshWrap = renderChatProductCards(rawSkus);
    if (freshWrap) {
      row.classList.add('has-product-cards');
      if (oldWrap) {
        oldWrap.replaceWith(freshWrap);
      } else {
        const timeNode = row.querySelector('.chat-bubble-time');
        if (timeNode) row.insertBefore(freshWrap, timeNode);
        else row.appendChild(freshWrap);
      }
    } else {
      // Tất cả sản phẩm trong nhóm này đã bị Admin xóa -> gỡ bỏ sạch thẻ xe khỏi khung chat
      if (oldWrap) oldWrap.remove();
      row.classList.remove('has-product-cards');
    }
  });
}
window.refreshRenderedChatProductCards = refreshRenderedChatProductCards;

function renderChatSuggestions(suggestions) {
  if (!Array.isArray(suggestions) || suggestions.length === 0) return null;
  const container = document.createElement('div');
  container.className = 'ai-chat-inline-suggestions';
  suggestions.slice(0, 3).forEach(s => {
    const cleanText = String(s || '').replace(/^[\u{1F300}-\u{1FAFF}\u2600-\u27BF\s]+/u, '').trim();
    if (!cleanText) return;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'ai-inline-sugg-pill';
    btn.textContent = cleanText;
    btn.onclick = () => sendQuickChatMessage(cleanText);
    container.appendChild(btn);
  });
  return container.children.length > 0 ? container : null;
}

function aiChatQuickAddToCart(productId, packType = 'box') {
  const box = document.getElementById('aiChatMessages');

  // CHẶN TRIỆT ĐỂ KHÁCH CHƯA ĐĂNG NHẬP THÊM VÀO GIỎ HÀNG TỪ AI CHATBOX
  if (!isCustomerAuthenticated()) {
    pendingPostLoginCartAction = {
      productId,
      quantity: 1,
      packType,
      openDrawer: false,
      fromChat: true
    };
    showToast('Vui lòng đăng nhập tài khoản để thêm mẫu xe vào giỏ hàng!', 'info');

    if (box) {
      box.querySelectorAll('.ai-chat-auth-hint').forEach(el => el.remove());
      const hint = document.createElement('div');
      hint.className = 'ai-chat-auth-hint';
      hint.innerHTML = `
        <span><i class="fa-solid fa-lock"></i> Anh/chị vui lòng <strong>đăng nhập</strong> để thêm xe vào giỏ hàng nhé!</span>
        <button type="button" class="btn-chat-login-now" onclick="openAuthModal('login')">Đăng nhập</button>
      `;
      box.appendChild(hint);
      scrollChatToBottom();
    }
    openAuthModal('login');
    return false;
  }

  const success = addToCart(productId, 1, packType);
  if (success !== false) {
    if (box) {
      box.querySelectorAll('.ai-chat-auth-hint').forEach(el => el.remove());
      const notif = document.createElement('div');
      notif.className = 'ai-chat-action-confirmed';
      notif.innerHTML = `<i class="fa-solid fa-circle-check"></i> Đã thêm bản <strong>${packType === 'card' ? 'Vỉ (Card)' : 'Hộp (Box)'}</strong> vào giỏ hàng! Anh/chị có thể bấm <strong>Giỏ hàng</strong> trên thanh menu để thanh toán bất cứ lúc nào ạ.`;
      box.appendChild(notif);
      scrollChatToBottom();
    }
    return true;
  }
  return false;
}
window.aiChatQuickAddToCart = aiChatQuickAddToCart;

function resumeBotChat() {
  sendQuickChatMessage('Quay lại chat với Bé Bot');
}
window.resumeBotChat = resumeBotChat;

function sendQuickChatMessage(text) {
  if (isSendingChatMsg) return;
  const input = document.getElementById('aiChatInput');
  if (input) {
    input.value = text;
    handleSendChatMessage();
  }
}
window.sendQuickChatMessage = sendQuickChatMessage;

async function escalateToHumanSupport() {
  if (isSendingChatMsg) return;
  const sessionId = getChatSessionId();
  const box = document.getElementById('aiChatMessages');
  try {
    const res = await api.post('/api/chat/escalate', { sessionId });
    if (res && res.data) {
      if (res.data.message && box) {
        const mid = Number(res.data.message.id || 0);
        if (!mid || !renderedChatMsgIds.has(mid)) {
          if (mid) {
            renderedChatMsgIds.add(mid);
            if (mid > lastSyncedChatMsgId) lastSyncedChatMsgId = mid;
          }
          box.appendChild(renderChatMessageBubble('bot', 'Bé Bot AI Săn Xe', res.data.message.message, 'Vừa xong', res.data.message));
          scrollChatToBottom();
        }
      }
      updateChatStatusUI('waiting_admin', res.data.pendingAdminCount || 1);
      if (api && typeof api.emitRealtimeSync === 'function') {
        api.emitRealtimeSync('CHAT_ESCALATED', { sessionId, isEscalated: true });
      }
      showToast('Đã gửi yêu cầu kết nối tới Quản trị viên Showroom!', 'success');
    }
  } catch (err) {
    showToast('Lỗi kết nối Quản trị viên, vui lòng gọi Hotline 0981.903.400!', 'error');
  }
}
window.escalateToHumanSupport = escalateToHumanSupport;




