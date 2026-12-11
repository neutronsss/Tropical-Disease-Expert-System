from __future__ import annotations

from app.ontology import OntologyData, display_label


DISEASE_DICTIONARY: dict[str, dict[str, object]] = {
    "BuruliUlcer": {
        "indonesian_name": "Ulkus Buruli",
        "aliases": ["Ulkus Buruli"],
        "category": "Infeksi Bakteri",
        "cause": "Mycobacterium ulcerans",
        "summary": "Infeksi kulit yang dapat mulai sebagai benjolan tanpa nyeri lalu berkembang menjadi luka borok.",
        "validation_status": "Sesuai",
        "validation_note": "",
        "source": "WHO Buruli Ulcer Fact Sheet & Global Report on NTDs 2025",
    },
    "ChagasDisease": {
        "indonesian_name": "Penyakit Chagas",
        "aliases": ["Penyakit Chagas", "Chagas"],
        "category": "Infeksi Parasit",
        "cause": "Trypanosoma cruzi; kutu triatomine",
        "summary": "Infeksi parasit yang dapat berlangsung lama dan memengaruhi jantung atau sistem pencernaan.",
        "validation_status": "Catatan Tambahan",
        "validation_note": "Gejala akut sering ringan atau tanpa gejala; komplikasi kronik dapat berupa kardiomiopati atau megaesofagus.",
        "source": "Materi Blok Kedokteran Tropis; WHO Chagas Disease Fact Sheet (2025)",
    },
    "Dengue": {
        "indonesian_name": "Demam Berdarah",
        "aliases": ["Demam Berdarah", "DBD"],
        "category": "Infeksi Virus",
        "cause": "Virus dengue; nyamuk Aedes aegypti/albopictus",
        "summary": "Infeksi virus yang dapat menyebabkan demam, nyeri tubuh, dan pada sebagian kasus mengalami fase kritis.",
        "validation_status": "Catatan Tambahan",
        "validation_note": "Vektor yang benar adalah nyamuk Aedes aegypti/albopictus.",
        "source": "Materi Blok Kedokteran Tropis; Kemenkes RI PNPK Tata Laksana Dengue; WHO Dengue Fact Sheet (2025)",
    },
    "Dracunculiasis": {
        "indonesian_name": "Penyakit Cacing Guinea",
        "aliases": ["Penyakit Cacing Guinea", "Dracunculiasis"],
        "category": "Infeksi Parasit",
        "cause": "Dracunculus medinensis; kutu air Cyclops",
        "summary": "Infeksi cacing parasit yang dapat menyebabkan rasa gatal dan keluarnya cacing melalui kulit.",
        "validation_status": "Perlu Revisi",
        "validation_note": "Masa inkubasi umumnya 10-14 bulan; perkiraan hari gejala pada ontologi perlu dikaji ulang.",
        "source": "WHO Dracunculiasis Fact Sheet & Eradication Programme",
    },
    "Echinococcosis": {
        "indonesian_name": "Penyakit Kista Hidatid",
        "aliases": ["Penyakit Kista Hidatid", "Ekinokokosis"],
        "category": "Infeksi Parasit",
        "cause": "Echinococcus granulosus atau E. multilocularis; anjing sebagai hospes definitif",
        "summary": "Infeksi parasit yang dapat membentuk kista pada hati atau paru dan sering tidak menimbulkan gejala selama bertahun-tahun.",
        "validation_status": "Catatan Tambahan",
        "validation_note": "Ruptur kista, ikterus obstruktif, infeksi kista, dan hemoptisis merupakan tanda gawat.",
        "source": "WHO Echinococcosis Fact Sheet & Global Report on NTDs 2025",
    },
    "FoodborneTrematodiases": {
        "indonesian_name": "Infeksi Cacing Pipih dari Makanan",
        "aliases": ["Infeksi Cacing Pipih dari Makanan", "Trematodiasis Pangan"],
        "category": "Infeksi Parasit",
        "cause": "Cacing pipih yang ditularkan melalui makanan",
        "summary": "Infeksi cacing pipih akibat makanan yang tercemar dan dapat memengaruhi saluran pencernaan atau empedu.",
        "validation_status": "Sesuai",
        "validation_note": "",
        "source": "WHO Foodborne Trematode Infections Fact Sheet & Global Report on NTDs 2025",
    },
    "HumanAfricanTrypanosomiasis": {
        "indonesian_name": "Penyakit Tidur",
        "aliases": ["Penyakit Tidur", "Tripanosomiasis Afrika", "Sleeping sickness"],
        "category": "Infeksi Parasit",
        "cause": "Trypanosoma brucei; lalat tsetse",
        "summary": "Infeksi parasit yang dapat mengganggu pola tidur dan, tanpa pengobatan, memengaruhi sistem saraf.",
        "validation_status": "Catatan Tambahan",
        "validation_note": "T.b. gambiense umumnya kronik; T.b. rhodesiense dapat berkembang lebih cepat.",
        "source": "Materi Blok Kedokteran Tropis; WHO Human African Trypanosomiasis Fact Sheet (2025)",
    },
    "Leishmaniasis": {
        "indonesian_name": "Kala-azar",
        "aliases": ["Kala-azar", "Leismaniasis", "Leishmaniasis"],
        "category": "Infeksi Parasit",
        "cause": "Leishmania; lalat pasir",
        "summary": "Infeksi parasit yang dapat menyebabkan demam berkepanjangan, luka kulit, atau pembesaran hati dan limpa.",
        "validation_status": "Perlu Revisi",
        "validation_note": "Bentuk visceral perlu diwaspadai jika demam berkepanjangan, anemia berat, perdarahan, atau perut membesar.",
        "source": "Materi Blok Kedokteran Tropis; WHO Leishmaniasis Fact Sheet (2025)",
    },
    "Leprosy": {
        "indonesian_name": "Kusta",
        "aliases": ["Kusta", "Lepra", "Hansen's disease"],
        "category": "Infeksi Bakteri",
        "cause": "Mycobacterium leprae atau M. lepromatosis",
        "summary": "Infeksi bakteri yang dapat menyerang kulit dan saraf, terutama jika muncul bercak mati rasa atau kelemahan.",
        "validation_status": "Perlu Revisi",
        "validation_note": "Inkubasi umumnya 2-5 tahun; lesi kusta biasanya tidak gatal dan dapat menyebabkan kerusakan saraf.",
        "source": "WHO Leprosy Fact Sheet (2026); Kemenkes RI PNPK Kusta",
    },
    "LymphaticFilariasis": {
        "indonesian_name": "Penyakit Kaki Gajah",
        "aliases": ["Penyakit Kaki Gajah", "Filariasis Limfatik"],
        "category": "Infeksi Parasit",
        "cause": "Cacing filaria; nyamuk",
        "summary": "Infeksi parasit yang dapat menyebabkan pembengkakan kelenjar getah bening dan tungkai.",
        "validation_status": "Catatan Tambahan",
        "validation_note": "Limfedema dapat berkembang selama enam bulan hingga lebih dari satu tahun.",
        "source": "Materi Blok Kedokteran Tropis; Permenkes No. 94/2014; WHO Lymphatic Filariasis Fact Sheet (2025)",
    },
    "Mycetoma": {
        "indonesian_name": "Kaki Madura",
        "aliases": ["Kaki Madura", "Misetoma", "Mycetoma"],
        "category": "Infeksi Jamur dan Bakteri",
        "cause": "Jamur atau bakteri aktinomisetoma",
        "summary": "Infeksi kronis jaringan subkutan yang dapat membentuk massa, sinus, dan butir pada cairan.",
        "validation_status": "Catatan Tambahan",
        "validation_note": "Eumisetoma dan aktinomisetoma memerlukan terapi yang berbeda; keterlibatan tulang adalah tanda gawat.",
        "source": "WHO Mycetoma Fact Sheet & Global Report on NTDs 2025",
    },
    "Noma": {
        "indonesian_name": "Noma",
        "aliases": ["Noma", "Cancrum oris"],
        "category": "Infeksi Bakteri",
        "cause": "Infeksi bakteri dengan kerusakan jaringan wajah dan mulut",
        "summary": "Infeksi jaringan wajah dan mulut yang dapat berkembang cepat dan memerlukan penanganan segera.",
        "validation_status": "Sesuai",
        "validation_note": "",
        "source": "WHO Noma Fact Sheet & Global Report on NTDs 2025",
    },
    "Onchocerciasis": {
        "indonesian_name": "Kebutaan Sungai",
        "aliases": ["Kebutaan Sungai", "River Blindness", "Onkoserciasis"],
        "category": "Infeksi Parasit",
        "cause": "Onchocerca volvulus; lalat hitam Simulium",
        "summary": "Infeksi parasit yang dapat menyebabkan gatal kulit, nodul, dan gangguan penglihatan.",
        "validation_status": "Sesuai",
        "validation_note": "Gatal dapat muncul dalam rentang hari hingga tahun sesuai respons imun.",
        "source": "WHO Onchocerciasis Fact Sheet (2025)",
    },
    "Rabies": {
        "indonesian_name": "Penyakit Anjing Gila",
        "aliases": ["Penyakit Anjing Gila", "Rabies"],
        "category": "Infeksi Virus",
        "cause": "Virus rabies",
        "summary": "Infeksi virus yang menyerang sistem saraf dan hampir selalu fatal setelah gejala neurologis muncul.",
        "validation_status": "Sesuai",
        "validation_note": "Cuci luka dengan sabun dan air mengalir minimal 15 menit lalu segera mendapat penilaian untuk VAR/SAR.",
        "source": "Materi Blok Kedokteran Tropis; Kemenkes RI Buku Saku Rabies; WHO Rabies Fact Sheet (2025)",
    },
    "Scabies": {
        "indonesian_name": "Kudis",
        "aliases": ["Kudis", "Gudik", "Skabies", "Scabies"],
        "category": "Infeksi Parasit",
        "cause": "Tungau Sarcoptes scabiei",
        "summary": "Infeksi tungau kulit yang menyebabkan gatal, terutama malam hari, serta ruam di sela jari dan lipatan.",
        "validation_status": "Sesuai",
        "validation_note": "",
        "source": "Materi Blok Kedokteran Tropis; Kemenkes RI PPK Scabies; WHO Scabies Fact Sheet (2025)",
    },
    "Schistosomiasis": {
        "indonesian_name": "Demam Keong",
        "aliases": ["Demam Keong", "Skistosomiasis", "Schistosomiasis"],
        "category": "Infeksi Parasit",
        "cause": "Schistosoma; siput air tawar",
        "summary": "Infeksi cacing parasit yang dapat memengaruhi saluran pencernaan dan urine.",
        "validation_status": "Catatan Tambahan",
        "validation_note": "Di Indonesia, S. japonicum ditemukan di Sulawesi Tengah dengan siput Oncomelania hupensis lindoensis.",
        "source": "Materi Blok Kedokteran Tropis; Kemenkes RI Pedoman Schistosomiasis; WHO Schistosomiasis Fact Sheet (2025)",
    },
    "SnakebiteEnvenoming": {
        "indonesian_name": "Gigitan Ular Berbisa",
        "aliases": ["Gigitan Ular Berbisa", "Snakebite Envenoming"],
        "category": "Toksin / Bisa",
        "cause": "Bisa ular",
        "summary": "Keracunan akibat bisa ular yang dapat menyebabkan nyeri, bengkak, perdarahan, atau gangguan napas.",
        "validation_status": "Catatan Tambahan",
        "validation_note": "Jangan memakai torniket, menyayat, mengisap luka, memberi alkohol, atau menggunakan NSAID.",
        "source": "WHO Snakebite Envenoming Fact Sheet (2026) & Guidelines for Management of Snakebites",
    },
    "SoilTransmittedHelminthiases": {
        "indonesian_name": "Cacingan",
        "aliases": ["Cacingan", "STH", "Soil-transmitted helminthiases"],
        "category": "Infeksi Parasit",
        "cause": "Cacing usus yang ditularkan melalui tanah",
        "summary": "Infeksi cacing usus yang dapat menyebabkan nyeri perut, diare, dan anemia.",
        "validation_status": "Sesuai",
        "validation_note": "Obat cacing diberikan sesuai program kesehatan atau resep dokter.",
        "source": "Materi Blok Kedokteran Tropis; Permenkes No. 15/2017; WHO STH Fact Sheet (2025)",
    },
    "Taeniasis": {
        "indonesian_name": "Infeksi Cacing Pita",
        "aliases": ["Infeksi Cacing Pita", "Taeniasis"],
        "category": "Infeksi Parasit",
        "cause": "Taenia saginata atau Taenia solium",
        "summary": "Infeksi cacing pita yang dapat menyebabkan nyeri perut dan segmen cacing keluar bersama tinja.",
        "validation_status": "Catatan Tambahan",
        "validation_note": "Segmen cacing umumnya muncul beberapa bulan setelah infeksi dan dapat ditularkan melalui tangan atau kuku yang tidak bersih.",
        "source": "Materi Blok Kedokteran Tropis; Kemenkes RI Pedoman Taeniasis/Sistiserkosis; WHO Taeniasis Fact Sheet (2025)",
    },
    "Trachoma": {
        "indonesian_name": "Trakoma",
        "aliases": ["Trakoma", "Trachoma"],
        "category": "Infeksi Bakteri",
        "cause": "Chlamydia trachomatis; lalat Musca sorbens",
        "summary": "Infeksi mata kronis yang dapat menyebabkan trikiasis dan gangguan penglihatan.",
        "validation_status": "Catatan Tambahan",
        "validation_note": "Trikiasis, nyeri mata, fotofobia, dan penurunan visus memerlukan pemeriksaan segera.",
        "source": "WHO Trachoma Fact Sheet & Global Report on NTDs 2025",
    },
    "Yaws": {
        "indonesian_name": "Patek",
        "aliases": ["Patek", "Frambusia", "Yaws"],
        "category": "Infeksi Bakteri",
        "cause": "Treponema pallidum pertenue",
        "summary": "Infeksi bakteri kulit yang dapat menimbulkan ruam, luka borok, dan benjolan papiloma.",
        "validation_status": "Sesuai",
        "validation_note": "",
        "source": "WHO Yaws Fact Sheet & Global Report on NTDs 2025; Kemenkes RI Eradikasi Frambusia",
    },
}


SYMPTOM_DESCRIPTIONS: dict[str, str] = {
    "Aerofobia": "Rasa takut atau tidak nyaman terhadap angin atau udara, terutama pada fase neurologis rabies.",
    "BengkakKelopakMataSatuSisi": "Pembengkakan kelopak mata pada satu sisi yang dapat muncul setelah gigitan vektor penyakit Chagas.",
    "BenjolanBawahKulit": "Benjolan atau nodul yang terasa di bawah kulit dan dapat terkait infeksi parasit.",
    "BenjolanPapilomaKulit": "Benjolan kulit berbentuk papiloma yang dapat muncul pada tahap tertentu infeksi patek.",
    "BenjolanTanpaNyeri": "Benjolan kulit yang tidak menimbulkan rasa sakit dan dapat berkembang menjadi luka.",
    "BercakKulitMatiRasa": "Bercak kulit dengan sensasi berkurang atau hilang yang perlu diperiksa karena dapat terkait kerusakan saraf.",
    "BintikMerahPtekie": "Bintik merah kecil pada kulit akibat perdarahan kecil di bawah kulit.",
    "BuluMataMelengkungKeDalam": "Bulu mata yang tumbuh atau melengkung ke arah bola mata sehingga dapat menggores mata.",
    "CacingKeluarDariKulit": "Cacing yang keluar melalui kulit, umumnya dari luka atau lepuh pada infeksi cacing Guinea.",
    "DemamTinggi": "Kenaikan suhu tubuh yang terasa tinggi dan dapat muncul pada berbagai infeksi tropis.",
    "Diare": "Buang air besar encer atau cair lebih sering dari biasanya.",
    "DiareBerdarah": "Buang air besar encer yang disertai darah dan dapat menunjukkan gangguan saluran pencernaan.",
    "GangguanPenglihatan": "Penurunan ketajaman, kabur, atau gangguan fungsi penglihatan yang memerlukan pemeriksaan.",
    "GangguanPolaTidur": "Tidur siang yang berlebihan atau kesulitan tidur malam yang dapat terjadi pada penyakit tidur.",
    "GatalKulit": "Rasa gatal pada kulit yang dapat disertai ruam atau perubahan kulit.",
    "GatalMemberatMalamHari": "Gatal kulit yang meningkat pada malam hari dan sering muncul pada kudis.",
    "Hidrofobia": "Rasa takut atau kejang saat mencoba minum atau melihat air, merupakan tanda neurologis rabies.",
    "Hipersalivasi": "Produksi air liur berlebihan yang dapat muncul pada fase neurologis rabies.",
    "Kejang": "Aktivitas kejang atau kontraksi otot tidak terkendali yang memerlukan penanganan segera.",
    "KeluarSegmenCacingDiTinja": "Bagian atau segmen cacing putih yang terlihat pada tinja dan dapat terkait infeksi cacing pita.",
    "KelumpuhanOtotPernapasan": "Kelemahan otot yang dapat mengganggu napas dan memerlukan pertolongan medis segera.",
    "KencingBerdarah": "Urine yang tampak merah atau bercampur darah.",
    "KistaHatiParu": "Kista yang terbentuk pada hati atau paru dan dapat tidak menimbulkan gejala untuk lama.",
    "LemasPucatAnemia": "Kelemahan disertai wajah atau kulit pucat akibat kadar darah merah berkurang.",
    "LukaBorok": "Luka terbuka pada kulit yang tidak cepat sembuh dan dapat membentuk ulkus.",
    "NyeriBelakangMata": "Nyeri di belakang bola mata yang dapat muncul pada infeksi dengue.",
    "NyeriHebatBengkak": "Nyeri kuat disertai pembengkakan pada area tertentu, termasuk daerah gigitan ular.",
    "NyeriPerut": "Rasa sakit atau tidak nyaman di bagian perut.",
    "NyeriSendi": "Nyeri pada sendi yang dapat disertai rasa sakit pada otot.",
    "PembengkakanKelenjar": "Pembesaran kelenjar getah bening yang dapat terasa keras atau nyeri.",
    "PembengkakanKerasBernanah": "Pembengkakan jaringan yang keras dan dapat mengeluarkan nanah atau butir.",
    "PembengkakanTungkai": "Pembengkakan pada tungkai atau kaki akibat penumpukan cairan atau gangguan aliran limfa.",
    "PembesaranHatiLimpa": "Hati dan limpa terasa atau tampak membesar, biasanya ditemukan melalui pemeriksaan.",
    "PembusukanJaringanWajahMulut": "Kerusakan jaringan wajah atau mulut yang meluas cepat dan memerlukan pertolongan segera.",
    "PenebalanSarafTepi": "Saraf tepi yang terasa menebal dan dapat disertai perubahan sensasi atau kelemahan.",
    "Perdarahan": "Keluar darah dari kulit, mulut, saluran pencernaan, atau bagian tubuh lainnya.",
    "RuamKulit": "Perubahan warna atau tekstur kulit yang dapat berupa bercak, bintik, atau benjolan.",
    "RuamSelaJariLipatan": "Ruam yang muncul pada sela jari, lipatan kulit, atau area yang lembap.",
    "SakitKuningKolangitis": "Kulit atau mata menguning dengan rasa sakit atau peradangan saluran empedu.",
}


def _item(ontology: OntologyData, identifier: str) -> dict[str, object]:
    return {
        "id": identifier,
        "label": ontology.labels.get(identifier, display_label(identifier)),
        "description": ontology.comments.get(identifier, SYMPTOM_DESCRIPTIONS.get(identifier, "")),
    }


def _disease_entry(ontology: OntologyData, disease: str) -> dict[str, object]:
    dictionary = DISEASE_DICTIONARY[disease]
    symptoms = [
        {
            **_item(ontology, symptom),
            "is_danger_sign": symptom in ontology.danger_signs,
        }
        for symptom in ontology.symptoms_by_disease.get(disease, {})
    ]
    danger_signs = [
        _item(ontology, sign)
        for sign in ontology.relations_for("memilikiTandaBahaya", disease)
    ]
    return {
        "id": disease,
        "label": str(dictionary["indonesian_name"]),
        "ontology_label": ontology.labels.get(disease, display_label(disease)),
        "aliases": dictionary["aliases"],
        "category": dictionary["category"],
        "cause": dictionary["cause"],
        "summary": dictionary["summary"],
        "validation_status": dictionary["validation_status"],
        "validation_note": dictionary["validation_note"],
        "source": dictionary["source"],
        "references": ontology.references.get(disease, []),
        "symptoms": sorted(symptoms, key=lambda item: str(item["label"])),
        "danger_signs": sorted(danger_signs, key=lambda item: str(item["label"])),
    }


def knowledge_tree(ontology: OntologyData) -> dict[str, object]:
    diseases = [
        _disease_entry(ontology, disease)
        for disease in ontology.diseases
        if disease in DISEASE_DICTIONARY
    ]
    return {
        "disclaimer": (
            "Peta ini memperlihatkan keterkaitan dalam basis pengetahuan, "
            "bukan diagnosis atau probabilitas penyakit."
        ),
        "diseases": sorted(diseases, key=lambda item: str(item["label"])),
    }


def knowledge_disease(ontology: OntologyData, disease: str) -> dict[str, object] | None:
    if disease not in ontology.diseases or disease not in DISEASE_DICTIONARY:
        return None
    return _disease_entry(ontology, disease)


def knowledge_symptom(ontology: OntologyData, symptom: str) -> dict[str, object] | None:
    if symptom not in ontology.symptoms:
        return None
    related_diseases = [
        {
            "id": disease,
            "label": _disease_entry(ontology, disease)["label"],
        }
        for disease, symptoms in ontology.symptoms_by_disease.items()
        if symptom in symptoms and disease in DISEASE_DICTIONARY
    ]
    return {
        **_item(ontology, symptom),
        "is_danger_sign": symptom in ontology.danger_signs,
        "related_diseases": sorted(related_diseases, key=lambda item: str(item["label"])),
    }
