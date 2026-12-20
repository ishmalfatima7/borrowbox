export const faculties = [
  {
    faculty: "Faculty of Life Sciences Business Management (UVAS Business School — UBS)",
    departments: [
      "Economics & Business Management (DEBM)",
      "Statistics & Computer Science (DSCS)",
      "Information Technology (IT)"
    ],
    programs: [
      "BBA (Bachelor of Business Administration)",
      "BS Computer Science (BSCS)",
      "MBA (1.5 Years)",
      "MBA Executive (2 Years)",
      "M.Phil Business Management",
      "Ph.D Business Management"
    ]
  },
  {
    faculty: "Faculty of Veterinary Science (FVS)",
    departments: [
      "Institute of Microbiology",
      "Pathology",
      "Parasitology",
      "Theriogenology",
      "Veterinary Medicine",
      "Veterinary Surgery",
      "Small Animal Clinical Sciences",
      "Epidemiology & Public Health"
    ],
    programs: [
      "Doctor of Veterinary Medicine (DVM)",
      "BS Applied Microbiology",
      "BS Medical Laboratory Technology (MLT)",
      "M.Phil Microbiology",
      "M.Phil Pathology",
      "M.Phil Clinical Medicine",
      "M.Phil Veterinary Surgery",
      "M.Phil Pet Animal Practices",
      "M.Phil Parasitology",
      "M.Phil Theriogenology",
      "M.Phil Epidemiology & Public Health",
      "M.Phil One Health",
      "Ph.D Veterinary Science"
    ]
  },
  {
    faculty: "Faculty of Bio-Sciences (FBS)",
    departments: [
      "Institute of Pharmaceutical Sciences (IPS)",
      "Institute of Biochemistry & Biotechnology (IBBT)",
      "Food Science & Human Nutrition (FSHN)",
      "Environmental Sciences",
      "Pharmacology & Toxicology",
      "Anatomy & Histology",
      "Physiology",
      "Social Sciences"
    ],
    programs: [
      "Doctor of Pharmacy (Pharm-D)",
      "BS Human Nutrition & Dietetics",
      "BS Food Science & Technology",
      "BS Biotechnology",
      "BS Biochemistry",
      "BS Environmental Science",
      "BS Biological Sciences",
      "M.Phil Food & Nutrition",
      "M.Phil Food Safety & Control",
      "M.Phil Biochemistry",
      "M.Phil Molecular Biology & Biotechnology",
      "M.Phil Forensic Sciences",
      "M.Phil Pharmaceutics",
      "M.Phil Pharmaceutical Chemistry",
      "M.Phil Pharmacology & Therapeutics",
      "M.Phil Pharmacy Practice",
      "M.Phil Pharmacology & Toxicology",
      "M.Phil Physiology",
      "M.Phil Anatomy & Histology",
      "M.Phil Environmental Sciences",
      "Ph.D Bio-Sciences"
    ]
  },
  {
    faculty: "Faculty of Animal Production & Technology (FAP&T)",
    departments: [
      "Livestock Management & Production",
      "Poultry Production",
      "Animal Nutrition",
      "Animal Breeding & Genetics",
      "Dairy Technology",
      "Meat Science & Technology",
      "Leather & Fiber Technology"
    ],
    programs: [
      "BS Poultry Science",
      "BS Dairy Technology",
      "BS Genetics",
      "BS Animal Products Technology",
      "M.Phil Animal Nutrition",
      "M.Phil Animal Breeding & Genetics",
      "M.Phil Genetics",
      "M.Phil Livestock Management",
      "M.Phil Poultry Production",
      "M.Phil Dairy Technology",
      "M.Phil Meat Science & Technology",
      "Ph.D Animal Production & Technology"
    ]
  },
  {
    faculty: "Faculty of Fisheries & Wildlife (FF&W)",
    departments: [
      "Fisheries & Aquaculture",
      "Wildlife & Ecology",
      "Biological Sciences"
    ],
    programs: [
      "BS Zoology",
      "BS Fisheries & Aquaculture",
      "BS Botany",
      "M.Phil Fisheries & Aquaculture",
      "M.Phil Wildlife & Ecology",
      "M.Phil Zoology",
      "M.Phil Botany",
      "Ph.D Fisheries & Wildlife"
    ]
  }
];

// Older student records may use a degree abbreviation as the department.
export function facultyFor(department: string) {
  if (department === "DVM") return faculties.find(group => group.faculty.endsWith("(FVS)"));
  if (department === "BBA / Business School") return faculties.find(group => group.faculty.includes("UBS"));
  return faculties.find(group => group.departments.includes(department));
}

export function matchesFaculty(department: string, program: string | null) {
  return !department || !program || !!facultyFor(department)?.programs.includes(program);
}

export const departments = new Set(faculties.flatMap(group => group.departments));
export const degreePrograms = new Set(faculties.flatMap(group => group.programs));
