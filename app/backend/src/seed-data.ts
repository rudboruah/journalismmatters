/**
 * Seed content copied from inspiration/extracted/templates (data/*.js and markup/*.html).
 * Bracketed text such as "[Date of the original investigation]" is placeholder copy
 * from the design source and is preserved on purpose.
 */

export interface SeedStory {
  slug: string;
  title: string;
  lede: string;
  theme: string;
  country: string;
  region: string;
  year_label: string;
  outlet: string;
  outlet_type: string;
  published_label: string;
  method: string;
  impact_type: string;
  impact_summary: string;
  byline: string;
  hero_image: string | null;
  hero_alt: string | null;
  hero_caption: string | null;
  bearing_witness: string[];
  what_changed: { title: string; text: string }[];
  what_changed_note: string;
  why_it_mattered: string[];
  quote_text: string;
  quote_attribution: string;
  newsroom_today: string;
  original_url: string;
  secondary_link_label: string;
  secondary_link_url: string;
  support_label: string;
  support_url: string;
  status: 'published' | 'draft';
  featured: 0 | 1;
  lat: number;
  lng: number;
}

export const THEMES: string[] = [
  "Defending democracy",
  "Accountability",
  "Local democracy",
  "Public health",
  "Environment",
  "Corruption",
  "Human rights"
];

export const STORIES: SeedStory[] = [
  {
    "slug": "potsdam-secret-meeting",
    "title": "A secret meeting near Potsdam, and the millions who took to the streets",
    "lede": "Nonprofit newsroom CORRECTIV went undercover to document a private gathering where AfD politicians, far-right activists and wealthy backers discussed plans for the forced deportation of millions of people living in Germany, including German citizens. Its report prompted some of the largest pro-democracy protests in the country’s recent history.",
    "theme": "Defending democracy",
    "country": "Germany",
    "region": "Europe",
    "year_label": "2024",
    "outlet": "CORRECTIV (Essen and Berlin)",
    "outlet_type": "Nonprofit, donation-funded investigative newsroom",
    "published_label": "10 January 2024 (English edition 15 January)",
    "method": "Undercover reporting, leaked documents, source corroboration",
    "impact_type": "Mass civic mobilisation · Political accountability",
    "impact_summary": "More than three million people joined pro-democracy protests, and a senior AfD aide who attended was ousted.",
    "byline": "Reporting by Marcus Bensmann, Justus von Daniels, Anette Dowideit, Jean Peters and Gabriela Keller",
    "hero_image": "/assets/story-potsdam/c5ebc586-0853-4f04-8e43-81f4e2272cf5.jpg",
    "hero_alt": "Collage of the villa near Potsdam where the November 2023 meeting took place, with two silhouetted attendees, their eyes covered by yellow bars, linked to its windows by yellow lines",
    "hero_caption": "Illustration: Mohamed Anwar – CORRECTIV",
    "bearing_witness": [
      "In October 2023 CORRECTIV received copies of invitation letters to a private meeting, sent by post to keep it secret and asking guests for donations towards a “masterplan”. The meeting took place on 25 November 2023 at a hotel outside Potsdam. Its central topic was “re-migration”: a plan, presented by Austrian Identitarian activist Martin Sellner, to remove asylum seekers, foreign residents and so-called “non-assimilated” citizens from Germany.",
      "A CORRECTIV reporter checked into the hotel under a false name and filmed inside. Hidden cameras recorded arrivals, and photographers worked from a rented raft on the lake. The newsroom collaborated with Greenpeace Germany’s investigative team, and corroborated what was said with sources inside the AfD. Over six weeks the team grew to eleven people, working on encrypted channels, reviewing hours of footage and taking the story through legal checks before publishing on 10 January 2024.",
      "The AfD rejects the description of itself as extremist and says it is a democratic party committed to the constitution."
    ],
    "what_changed": [
      {
        "title": "Mass civic mobilisation.",
        "text": "More than three million people joined protests against far-right extremism in hundreds of towns and cities across Germany in the following weeks."
      },
      {
        "title": "Political response.",
        "text": "Chancellor Olaf Scholz responded publicly the morning after publication, and many politicians called for examining whether the AfD could be banned."
      },
      {
        "title": "Accountability.",
        "text": "Roland Hartwig, personal aide to AfD leader Alice Weidel and a meeting attendee, was ousted five days after the story ran."
      },
      {
        "title": "A national conversation.",
        "text": "ARD’s Tagesschau covered the story for 13 consecutive days, and international outlets including The New York Times and The Guardian followed it."
      },
      {
        "title": "Local journalism joined in.",
        "text": "Through the CORRECTIV.Lokal network, regional newsrooms traced local attendees; the Stader Tageblatt identified another AfD politician who confirmed he had attended."
      }
    ],
    "what_changed_note": "Within ten weeks the AfD fell by around five points in national polls, though analysts caution this cannot be attributed to the story alone. Impact as reported by the Reuters Institute, April 2024.",
    "why_it_mattered": [
      "The meeting was designed never to be seen. By putting it on the record, a small nonprofit newsroom turned a private plan into a public question about the constitution and equal citizenship, and millions of people answered it. The story was later published in eleven languages, including sign language and easy language, and staged as theatrical readings across Germany.",
      "As CORRECTIV co-founder Daniel Drepper has noted, impact like this is hard to measure: no law has yet changed, but the reporting reshaped political debate and motivated people to engage and to fund journalism."
    ],
    "quote_text": "“The reaction to our work shows what journalism can actually achieve.”",
    "quote_attribution": "Gabriela Keller, investigative reporter, CORRECTIV, speaking to the Reuters Institute",
    "newsroom_today": "Founded in 2014 as Germany’s first donation-funded investigative newsroom, CORRECTIV relies roughly equally on reader donations and foundation or institutional grants, and publishes every donation over €1,000. In the three months after the story, its regular donors rose from about 9,200 to nearly 16,000. The reporters involved also faced threats and legal challenges, which the newsroom had successfully defended as of spring 2024.",
    "original_url": "https://correctiv.org/en/latest-stories/2024/01/15/secret-plan-against-germany/",
    "secondary_link_label": "Impact analysis: Reuters Institute",
    "secondary_link_url": "https://reutersinstitute.politics.ox.ac.uk/news/scoop-nonprofit-correctiv-sparked-huge-pro-democracy-protests-all-over-germany-how-did-they",
    "support_label": "Support CORRECTIV",
    "support_url": "https://correctiv.org/en/single-donation/",
    "status": "published",
    "featured": 1,
    "lat": 52.4,
    "lng": 13.06
  },
  {
    "slug": "bickershaw-illegal-waste",
    "title": "A mountain of illegal waste in a Wigan village, and the reporting that forced action",
    "lede": "For more than a year, reporters documented an estimated 25,000 tonnes of illegally dumped waste piling up beside homes and a primary school in Bickershaw, near Wigan. The coverage turned a local nuisance into a national scandal, followed by a criminal investigation, arrests and a government-funded clean-up.",
    "theme": "Environment",
    "country": "United Kingdom",
    "region": "Europe",
    "year_label": "2025–26",
    "outlet": "Manchester Evening News",
    "outlet_type": "Regional daily news publisher",
    "published_label": "[Date of the original investigation]",
    "method": "[On-the-ground reporting, resident testimony: to confirm]",
    "impact_type": "Criminal investigation · Government-funded clean-up",
    "impact_summary": "Site closure orders, five arrests and a government-funded clean-up of around 25,000 tonnes of waste.",
    "byline": "Reporting by the Manchester Evening News [reporter names to be confirmed] and Wigan Today, with follow-up investigations by Sky News and Channel 4 News",
    "hero_image": null,
    "hero_alt": null,
    "hero_caption": null,
    "bearing_witness": [
      "From January 2025, lorries began tipping waste at a former scrapyard on Bolton House Road in Bickershaw. Within months it had grown into a mound up to 20 metres high, made up of household rubbish, plastics and potentially hazardous materials, a short distance from homes and Bickershaw Primary School. Residents complained of the smell, rats and flies, and said their homes had become unsellable. In the summer of 2025 the waste caught fire and burned for days, forcing the school to close.",
      "[What the Manchester Evening News investigation revealed and how it was reported: to be completed from the original article.]",
      "The local paper, Wigan Today, kept the story in front of readers throughout, and national outlets followed. Sky News commissioned tests that found a toxic mix of hundreds of chemicals at the site, and Channel 4 News revealed that about a third of the land is vested in the Duchy of Lancaster, the King’s private estate."
    ],
    "what_changed": [
      {
        "title": "The site was shut down.",
        "text": "Closure orders were placed on the site, and a court order barred waste from being taken to neighbouring land."
      },
      {
        "title": "A criminal investigation.",
        "text": "The Environment Agency’s National Environmental Crime Unit took the lead. One man was arrested in May 2026 and four more in August 2026, on suspicion of environmental, fraud and money laundering offences."
      },
      {
        "title": "A funded clean-up.",
        "text": "The Government agreed to pay for clearing the site, at an estimated cost of around £4.5 million. A specialist contractor has been appointed and preparatory work has begun."
      },
      {
        "title": "National scrutiny.",
        "text": "The site was raised in the House of Lords, and the Environment Agency faced questions over its handling of large-scale illegal waste sites."
      }
    ],
    "what_changed_note": "The criminal investigation is ongoing and no one has been charged. Status as of November 2026.",
    "why_it_mattered": [
      "For months, residents reported what was happening and felt nobody was listening. Regional and local reporters gave their complaints a public record and kept returning to the story, until national media, Parliament and government acted. It shows what local journalism does that no one else will: notice what is happening on a single street, and refuse to let it be ignored."
    ],
    "quote_text": "“[Quote from a resident or the reporter, to be supplied by the newsroom.]”",
    "quote_attribution": "[Name, role]",
    "newsroom_today": "[The Manchester Evening News newsroom today: its role in Greater Manchester, how its journalism is funded, and the pressures facing regional news. To be confirmed with the newsroom.]",
    "original_url": "https://www.manchestereveningnews.co.uk/news/greater-manchester-news/enormous-illegal-greater-manchester-waste-33313702",
    "secondary_link_label": "Official updates: Environment Agency",
    "secondary_link_url": "https://engageenvironmentagency.uk.engagementhq.com/greater-manchester-illegal-waste-sites",
    "support_label": "Read the Manchester Evening News",
    "support_url": "https://www.manchestereveningnews.co.uk/",
    "status": "published",
    "featured": 0,
    "lat": 53.51,
    "lng": -2.61
  },
  {
    "slug": "poisoned-tampa-lead",
    "title": "Poisoned: how a local newspaper exposed the lead factory regulators had stopped watching",
    "lede": "The Tampa Bay Times revealed that Florida’s only lead smelter had exposed its workers to dangerous levels of lead and polluted the surrounding community, while federal safety inspectors had not set foot inside for five years. Its reporting led to federal fines, new safety measures and a Pulitzer Prize.",
    "theme": "Environment",
    "country": "United States",
    "region": "North America",
    "year_label": "2021",
    "outlet": "Tampa Bay Times",
    "outlet_type": "Regional daily newspaper, owned by a nonprofit",
    "published_label": "March 2021, with follow-ups through December 2021",
    "method": "Public records, company air and blood-lead data, worker testimony",
    "impact_type": "Federal enforcement · Safety reforms",
    "impact_summary": "Federal fines of more than $319,000, safer conditions for workers and a Pulitzer Prize.",
    "byline": "Reporting by Corey G. Johnson, Rebecca Woolington and Eli Murray, in collaboration with FRONTLINE (PBS) through its Local Journalism Initiative",
    "hero_image": null,
    "hero_alt": null,
    "hero_caption": null,
    "bearing_witness": [
      "The story began with a different investigation. Reporters looking into lead in the water at local schools were handed a state health report showing that Hillsborough County had more adults diagnosed with lead poisoning than any other county in Florida. The trail led to Gopher Resource, a factory in Tampa that recovers lead from old car batteries and melts it into new blocks of metal, the last lead smelter operating in the state.",
      "Over 18 months, the three reporters examined thousands of pages of company and regulatory records, the plant’s own air-lead monitoring data, workers’ compensation filings, 911 calls and incident reports. All three trained and qualified as certified lead inspectors so they could understand what they were seeing. They found that the factory, whose workforce was largely made up of minority and immigrant workers, had exposed employees to high levels of lead: from 2014 to 2018 alone, more than 450 blood tests of workers showed elevated lead levels. Lead from the plant was also polluting the surrounding neighbourhood.",
      "Meanwhile, the federal Occupational Safety and Health Administration (OSHA), whose Tampa office was about five miles away, had not inspected the factory in five years.",
      "[Gopher Resource’s response to the findings: to be added.]"
    ],
    "what_changed": [
      {
        "title": "Regulators went back in.",
        "text": "Prompted by the series, OSHA opened an investigation in April 2021. Federal and county regulators examined the smelter and confirmed the newspaper’s findings."
      },
      {
        "title": "Federal penalties.",
        "text": "In September 2021 OSHA cited Gopher Resource for a willful violation, finding it had knowingly exposed workers to high levels of airborne lead, with fines of more than $319,000. A contractor working at the plant was also cited."
      },
      {
        "title": "Safer conditions.",
        "text": "The reporting forced safety measures to better protect workers and nearby residents."
      },
      {
        "title": "Political pressure.",
        "text": "Congresswoman Kathy Castor called for action and an investigation into the company."
      },
      {
        "title": "A national lesson.",
        "text": "The Times followed up with recommendations for fixing gaps in federal oversight of lead exposure, which OSHA acknowledged was outdated."
      }
    ],
    "what_changed_note": "The series won the 2022 Pulitzer Prize for Investigative Reporting and a George Polk Award for Local Reporting.",
    "why_it_mattered": [
      "The workers most at risk had little power to make themselves heard, and the agency responsible for protecting them was not looking. A local newspaper was the only institution that did. Its reporting turned private suffering, recorded in blood tests and incident reports, into public evidence that regulators could no longer ignore.",
      "It also shows what this journalism costs. The Times devoted more than $500,000 to its lead poisoning investigations over about two years, with support from FRONTLINE’s Local Journalism Initiative. Few local newsrooms can still afford that kind of commitment."
    ],
    "quote_text": "“[Quote from a worker or one of the reporters, to be supplied by the newsroom.]”",
    "quote_attribution": "[Name, role]",
    "newsroom_today": "The Tampa Bay Times is owned by the Poynter Institute, a nonprofit school for journalism, an ownership model designed to protect its independence. “Poisoned” was its 14th Pulitzer Prize. [Current funding and newsroom details: to be confirmed with the Times.]",
    "original_url": "https://www.tampabay.com/poisoned",
    "secondary_link_label": "The federal fines: FRONTLINE",
    "secondary_link_url": "https://www.pbs.org/wgbh/frontline/article/osha-fines-tampa-lead-factory-319000",
    "support_label": "Read the Tampa Bay Times",
    "support_url": "https://www.tampabay.com/",
    "status": "published",
    "featured": 0,
    "lat": 27.95,
    "lng": -82.46
  }
];

export type FundingCategory = 'public' | 'platform' | 'philanthropy' | 'reader' | 'invest' | 'ownership';

export const FUNDING_MODELS: {
  category: FundingCategory;
  where_label: string;
  name: string;
  text: string;
  url: string;
  link_text: string;
  sort_order: number;
}[] = [
  {
    "category": "public",
    "where_label": "Norway",
    "name": "Production subsidy for news media",
    "text": "The state supports news outlets through a production subsidy awarded on objective criteria by the Norwegian Media Authority, at arm’s length from government, with weight given to smaller and local titles.",
    "url": "https://www.medietilsynet.no/",
    "link_text": "Norwegian Media Authority",
    "sort_order": 1
  },
  {
    "category": "public",
    "where_label": "United States · New Jersey",
    "name": "New Jersey Civic Information Consortium",
    "text": "A state-funded nonprofit that makes grants to strengthen local news and civic information across New Jersey, and now also hosts the state’s Press Forward chapter.",
    "url": "https://njcivicinfo.org/",
    "link_text": "NJ Civic Information Consortium",
    "sort_order": 2
  },
  {
    "category": "public",
    "where_label": "United Kingdom",
    "name": "Local Democracy Reporting Service",
    "text": "The BBC funds reporters who are employed by regional and local news publishers to cover councils and other public bodies, with their stories shared across partner outlets.",
    "url": "https://www.bbc.co.uk/lnp",
    "link_text": "BBC Local News Partnerships",
    "sort_order": 3
  },
  {
    "category": "platform",
    "where_label": "Canada",
    "name": "Online News Act and the Canadian Journalism Collective",
    "text": "Google pays C$100 million a year, indexed to inflation, in return for an exemption from the Online News Act. An independent nonprofit collective distributes it to more than 400 eligible news organisations, largely according to the journalists they employ.",
    "url": "https://crtc.gc.ca/eng/publications/reports/ona26.htm",
    "link_text": "CRTC report on the Act",
    "sort_order": 1
  },
  {
    "category": "platform",
    "where_label": "Australia",
    "name": "News Bargaining Incentive",
    "text": "Passed in August 2026, it requires the largest digital platforms to strike commercial deals with Australian news publishers or pay a charge of 2.5 per cent of their Australian advertising revenue. It closes a gap in the earlier News Media Bargaining Code, which platforms could avoid by dropping news.",
    "url": "https://www.adnews.com.au/news/news-bargaining-incentive-passes-parliament",
    "link_text": "Report on the new law",
    "sort_order": 2
  },
  {
    "category": "platform",
    "where_label": "Indonesia",
    "name": "Publisher Rights Regulation",
    "text": "A 2024 presidential regulation requires digital platforms to cooperate with and compensate news publishers. Its future is uncertain following a trade agreement with the United States, and a new copyright bill could put payments on a statutory footing.",
    "url": "https://asiaiplaw.com/section/cover-story/indonesia-seeks-to-rewrite-the-rules-on-journalism-and-copyright",
    "link_text": "Analysis of the proposals",
    "sort_order": 3
  },
  {
    "category": "philanthropy",
    "where_label": "United States",
    "name": "Press Forward",
    "text": "A national coalition of foundations that has pledged more than $500 million to local news, with dozens of local chapters. A 2027 matching challenge will triple reader donations to newsrooms in 12 communities.",
    "url": "https://www.pressforward.news/",
    "link_text": "Press Forward",
    "sort_order": 1
  },
  {
    "category": "philanthropy",
    "where_label": "Global",
    "name": "International Fund for Public Interest Media",
    "text": "A multilateral fund backed by governments and philanthropies that supports independent media in low- and middle-income countries. It has funded more than 140 organisations in 34 countries, and in 2025 Ghana became its first African government donor.",
    "url": "https://ifpim.org/",
    "link_text": "International Fund",
    "sort_order": 2
  },
  {
    "category": "philanthropy",
    "where_label": "Europe",
    "name": "Civitates",
    "text": "A pooled fund of European philanthropic foundations supporting independent public interest journalism and a healthy democratic public sphere in Europe.",
    "url": "https://civitates-eu.org/",
    "link_text": "Civitates",
    "sort_order": 3
  },
  {
    "category": "philanthropy",
    "where_label": "Europe",
    "name": "Journalismfund Europe",
    "text": "A nonprofit that awards grants to independent journalists for investigative and cross-border reporting projects.",
    "url": "https://www.journalismfund.eu/",
    "link_text": "Journalismfund Europe",
    "sort_order": 4
  },
  {
    "category": "reader",
    "where_label": "Germany",
    "name": "CORRECTIV",
    "text": "Germany’s first donation-funded investigative newsroom, supported roughly equally by readers and foundations, and transparent about every donation over €1,000.",
    "url": "https://correctiv.org/en/",
    "link_text": "CORRECTIV",
    "sort_order": 1
  },
  {
    "category": "reader",
    "where_label": "South Africa",
    "name": "Daily Maverick",
    "text": "Its voluntary Maverick Insider membership keeps all journalism free to read while some 30,000 paying members support it, one of the most successful reader revenue models in the world.",
    "url": "https://www.dailymaverick.co.za/",
    "link_text": "Daily Maverick",
    "sort_order": 2
  },
  {
    "category": "reader",
    "where_label": "Philippines",
    "name": "Rappler",
    "text": "The independent newsroom co-founded by Nobel Peace Prize laureate Maria Ressa, controlled by its journalists. Its Rappler+ membership grew from loyal readers who stood by it under political attack, and sits alongside events, branded content, data services and grants in a deliberately diverse revenue mix.",
    "url": "https://www.rappler.com/plus",
    "link_text": "Rappler+",
    "sort_order": 3
  },
  {
    "category": "reader",
    "where_label": "Switzerland",
    "name": "Republik",
    "text": "An ad-free digital magazine owned by a cooperative of its readers, funded entirely by memberships.",
    "url": "https://www.republik.ch/",
    "link_text": "Republik",
    "sort_order": 4
  },
  {
    "category": "reader",
    "where_label": "United Kingdom",
    "name": "The Guardian’s reader support",
    "text": "The Guardian keeps its journalism free to read and asks readers to contribute voluntarily, now one of its largest sources of revenue.",
    "url": "https://support.theguardian.com/",
    "link_text": "Guardian supporters",
    "sort_order": 5
  },
  {
    "category": "invest",
    "where_label": "Global",
    "name": "Media Development Investment Fund",
    "text": "A nonprofit investment fund that provides loans, equity and advice to independent media in countries where press freedom is under threat. Over 30 years it has provided more than $345 million in financing, and its programmes include support for media start-ups in southern Africa.",
    "url": "https://www.mdif.org/",
    "link_text": "MDIF",
    "sort_order": 1
  },
  {
    "category": "invest",
    "where_label": "Latin America",
    "name": "SembraMedia",
    "text": "A nonprofit that maps, researches and supports independent digital media across Latin America, helping outlets diversify their revenue, including through the Velocidad accelerator created with ICFJ and Luminate.",
    "url": "https://sembramedia.org/en/who-we-are/",
    "link_text": "SembraMedia",
    "sort_order": 2
  },
  {
    "category": "ownership",
    "where_label": "United Kingdom",
    "name": "The Scott Trust",
    "text": "Owner of the Guardian, set up to secure its financial and editorial independence in perpetuity, with profits reinvested in journalism.",
    "url": "https://www.theguardian.com/the-scott-trust",
    "link_text": "The Scott Trust",
    "sort_order": 1
  },
  {
    "category": "ownership",
    "where_label": "Norway",
    "name": "Tinius Trust",
    "text": "A foundation that is the controlling shareholder of Schibsted Media, owner of leading Nordic titles, with a mandate to safeguard their editorial independence.",
    "url": "https://tinius.com/",
    "link_text": "Tinius Trust",
    "sort_order": 2
  },
  {
    "category": "ownership",
    "where_label": "United States",
    "name": "The Lenfest Institute for Journalism",
    "text": "A nonprofit that owns The Philadelphia Inquirer and supports local news more widely, combining a commercial newspaper with philanthropic ownership.",
    "url": "https://www.lenfestinstitute.org/",
    "link_text": "Lenfest Institute",
    "sort_order": 3
  }
];

export const CRISIS_STATS: {
  region: 'us' | 'europe';
  figure: string;
  text: string;
  source: string;
  url: string;
  sort_order: number;
}[] = [
  {
    "region": "us",
    "figure": "3,500",
    "text": "Newspapers closed since 2005, almost 40% of the total, and still at a rate of more than two a week.",
    "source": "Medill State of Local News Report, 2025",
    "url": "https://localnewsinitiative.northwestern.edu/projects/state-of-local-news/2025/",
    "sort_order": 1
  },
  {
    "region": "us",
    "figure": "270,000",
    "text": "Newspaper jobs lost since 2005: employment fell from about 365,000 to about 92,000.",
    "source": "Medill State of Local News Report, 2025",
    "url": "https://www.poynter.org/business-work/2025/medill-report-local-news-closures-independent-papers-news-deserts/",
    "sort_order": 2
  },
  {
    "region": "us",
    "figure": "57%",
    "text": "Fall in newspaper newsroom jobs (reporters, editors, photographers) between 2008 and 2020, from about 71,000 to 31,000.",
    "source": "Pew Research Center, from Bureau of Labor Statistics data",
    "url": "https://www.pewresearch.org/short-reads/2021/07/13/u-s-newsroom-employment-has-fallen-26-since-2008/",
    "sort_order": 3
  },
  {
    "region": "us",
    "figure": "50 million",
    "text": "Americans with limited or no access to local news. 213 counties have no local news source at all.",
    "source": "Medill State of Local News Report, 2025",
    "url": "https://www.medill.northwestern.edu/news/2025/news-deserts-hit-new-high-and-50-million-have-limited-access-to-local-news-study-finds.html",
    "sort_order": 4
  },
  {
    "region": "europe",
    "figure": "293",
    "text": "UK local newspapers closed since 2005.",
    "source": "Press Gazette, 2024",
    "url": "https://pressgazette.co.uk/publishers/regional-newspapers/local-newspaper-closures-uk-2022-to-2024/",
    "sort_order": 1
  },
  {
    "region": "europe",
    "figure": "2 in 3",
    "text": "Journalist jobs gone at the UK’s three largest local publishers: about 3,000 today, against 9,000 in 2007.",
    "source": "Press Gazette",
    "url": "https://pressgazette.co.uk/publishers/regional-newspapers/local-newspaper-closures-uk-2022-to-2024/",
    "sort_order": 2
  },
  {
    "region": "europe",
    "figure": "17%",
    "text": "Fall in the number of journalists employed by German local newspapers between 2010 and 2020.",
    "source": "Centre for Media Pluralism and Media Freedom, EUI, 2024",
    "url": "https://cmpf.eui.eu/local-media-for-democracy-country-focus-germany/",
    "sort_order": 3
  }
];

export const JOURNALISM_ROLES: { title: string; text: string; sort_order: number }[] = [
  {
    "title": "Bears witness",
    "text": "Reporters go where others cannot and put on the record what the powerful would rather keep unseen.",
    "sort_order": 1
  },
  {
    "title": "Holds power to account",
    "text": "Investigations expose wrongdoing and lead to resignations, inquiries and reform.",
    "sort_order": 2
  },
  {
    "title": "Informs citizens",
    "text": "Verified facts give people what they need to vote, debate and decide.",
    "sort_order": 3
  },
  {
    "title": "Connects communities",
    "text": "Local reporting gives communities a shared account of their own lives and institutions.",
    "sort_order": 4
  }
];

export const ORG_OBJECTS: { n: string; title: string; text: string; sort_order: number }[] = [
  {
    "n": "01",
    "title": "Document impact",
    "text": "Record and verify the civic impact of independent public interest journalism around the world.",
    "sort_order": 1
  },
  {
    "n": "02",
    "title": "Make the evidence public",
    "text": "Make that record freely available to citizens, policymakers, funders and the news industry.",
    "sort_order": 2
  },
  {
    "n": "03",
    "title": "Show what is at stake",
    "text": "Raise awareness of the crisis facing independent journalism and what its loss would mean for democracy.",
    "sort_order": 3
  },
  {
    "n": "04",
    "title": "Promote sustainable financing",
    "text": "Share new public, private and philanthropic models for funding independent journalism, particularly local and regional, through convening and dissemination.",
    "sort_order": 4
  }
];

export const BOARD_MEMBERS: { name: string; role: string; bio: string; sort_order: number }[] = [
  {
    "name": "Stephen Dunbar-Johnson",
    "role": "Founder and Director",
    "bio": "A senior international media executive with more than four decades in the industry. He was President, International at The New York Times from 2013 to 2026, and earlier Publisher of the International Herald Tribune, having begun his career at the Financial Times in 1984. He is a Non-Executive Director of Nations Media Group.",
    "sort_order": 1
  },
  {
    "name": "Martin Gottlieb",
    "role": "Director",
    "bio": "A former editor at The New York Times and former Editor-in-Chief of The Record in Bergen County, New Jersey. Based in the United States.",
    "sort_order": 2
  },
  {
    "name": "Stig Ørskov",
    "role": "Director",
    "bio": "President of WAN-IFRA, the World Association of News Publishers, and former CEO of Politiken. Based in Denmark.",
    "sort_order": 3
  }
];

export const VIDEOS: {
  title: string;
  theme: string;
  meta: string;
  length_label: string;
  featured: 0 | 1;
  story_slug: string | null;
  status: 'published' | 'draft';
}[] = [
  {
    title: '[Inside the CORRECTIV investigation: video subject to permission]',
    theme: 'Defending democracy',
    meta: '[Short description of the film, its source and running time.]',
    length_label: '',
    featured: 1,
    story_slug: 'potsdam-secret-meeting',
    status: 'published',
  },
  { title: "[Bickershaw: the village under 25,000 tonnes of waste]", theme: "Environment", meta: "[Manchester Evening News · UK]", length_label: "[4:10]", featured: 0, story_slug: 'bickershaw-illegal-waste', status: 'published' },
  { title: "[Video title]", theme: "Defending democracy", meta: "[Outlet · Country]", length_label: "[3:00]", featured: 0, story_slug: null, status: 'published' },
  { title: "[Video title]", theme: "Accountability", meta: "[Outlet · Country]", length_label: "[5:20]", featured: 0, story_slug: null, status: 'published' },
  { title: "[Video title]", theme: "Local democracy", meta: "[Outlet · Country]", length_label: "[2:45]", featured: 0, story_slug: null, status: 'published' },
  { title: "[Video title]", theme: "Public health", meta: "[Outlet · Country]", length_label: "[6:05]", featured: 0, story_slug: null, status: 'published' },
  { title: "[Video title]", theme: "Human rights", meta: "[Outlet · Country]", length_label: "[3:30]", featured: 0, story_slug: null, status: 'published' },
];
