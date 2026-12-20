// The demo world: Wrenmouth City Council's records team (fictional). Every person, company and figure below is made
// up for the demo. Dates are relative (calendar days before the day the demo is loaded), so the queue always looks
// live: some requests are due this week, one is overdue, one is paused.
//
// The story it supports (see docs/DEMO_SCRIPT.md):
//   1. FOI "All consultant contracts signed in 2025" arrives; the same request was answered in the spring.
//   2. Twelve near-identical cyber-attack requests from a journalist network: a round-robin, answered once.
//   3. The third request for pothole compensation figures: publish them to the disclosure log.
//   4. A citizen searches the portal for "parking fines" and finds the published answer before filing.

export const ORG = { name: 'Wrenmouth City Council', team: 'Information Governance team', site: 'wrenmouth.gov.example' };
export const PROJECT = { key: 'FOI', name: 'Wrenmouth Information Requests' };
export const SPACE = { key: 'WRENFOI', name: 'Wrenmouth FOI Disclosure Log' };
export const REQUEST_TYPE = { name: 'Information request', description: 'Ask for recorded information held by Wrenmouth City Council (FOI or EIR).' };
export const SYNTH_NOTE = 'Demo data: Wrenmouth City Council and everyone in it are fictional.';

const P = (name, org, kind) => ({ name, org, kind });
const R = (outcome, summary, documents = [], exemptions = []) => ({ outcome, summary, documents: documents.map((title) => ({ title })), exemptions });

// ---- Past requests, answered -------------------------------------------------------------------------------------
// id, law, received (days ago), answered (days ago), requester, title, text, release, publish (disclosure log)
export const PAST = [
  // consultancy spend, financial years: asked twice for 2023/24, twice for 2024/25
  ['P01', 'uk-foia', 610, 588, P('Hannah Ruiz', 'Wrenmouth Echo', 'journalist'), 'Spending on external consultants 2023/24',
    'Please provide the total amount the council spent on external consultants and consultancy firms in the financial year 2023/24, broken down by supplier and by department.',
    R('released', 'Total consultancy spend 2023/24 was £2.41m across 37 suppliers. Spreadsheet by supplier and directorate released in full.', ['Consultancy spend 2023-24 by supplier.xlsx'])],
  ['P02', 'uk-foia', 520, 497, P('Tom Akers', null, 'member-of-public'), 'Consultancy costs 2023-24',
    'How much did Wrenmouth City Council pay to consultancies in 2023-24? Please list each consultancy and the amount paid.',
    R('released', 'Re-sent the 2023/24 consultancy spreadsheet released three months earlier: £2.41m across 37 suppliers.', ['Consultancy spend 2023-24 by supplier.xlsx'])],
  ['P03', 'uk-foia', 248, 226, P('Hannah Ruiz', 'Wrenmouth Echo', 'journalist'), 'Spending on external consultants 2024/25',
    'Please provide the total amount spent on external consultants and consultancy firms in the financial year 2024/25, broken down by supplier and department.',
    R('released', 'Total consultancy spend 2024/25 was £2.96m across 41 suppliers, up 23% on 2023/24. Released in full.', ['Consultancy spend 2024-25 by supplier.xlsx'])],
  ['P04', 'uk-foia', 190, 166, P('Priya Natarajan', 'TaxWatch Wrenmouth', 'campaign'), 'Money paid to consultancy firms in 2024/25',
    'Could you tell me how much the council paid consultancy firms in 2024/25, and which firms received the most?',
    R('released', 'Pointed to the 2024/25 consultancy spreadsheet released in the spring; top three suppliers named.', ['Consultancy spend 2024-25 by supplier.xlsx'])],
  // consultancy contracts signed in 2025: the request the demo opens with
  ['P05', 'uk-foia', 288, 268, P('Daniel Osei', 'Public Contracts Monitor', 'researcher'), 'Consultancy contracts signed in 2025',
    'Please send copies of, or details for, all consultancy contracts the council signed in 2025: supplier, purpose, start and end dates, and contract value.',
    R('part-released', '14 consultancy contracts signed in 2025, with supplier, purpose, dates and value. Day rates in two contracts withheld as commercially sensitive. Queries about the register went to the contract manager, Priya Shah, on 07700 900461 or priya.shah@wrenmouth.gov.uk.', ['Consultancy contracts 2025 register.xlsx', 'Redaction schedule.pdf'], ['FOIA s.43(2) Commercial interests'])],
  // parking fines: asked three times for 2024, then published; 2025 published straight away
  ['P06', 'uk-foia', 560, 541, P('Mark Feeney', null, 'member-of-public'), 'Parking fines issued in 2024',
    'How many penalty charge notices (parking fines) did the council issue in 2024, and how much income did they raise? Please break this down by street.',
    R('released', '61,204 PCNs issued in 2024, raising £2.1m. Breakdown by street released.', ['PCNs by street 2024.xlsx'])],
  ['P07', 'uk-foia', 470, 449, P('Grace Liu', 'Wrenmouth Drivers Forum', 'campaign'), 'Number of parking tickets in 2024 by road',
    'Please tell me how many parking tickets were issued on each road in Wrenmouth during 2024 and the total income from them.',
    R('released', 'Re-sent the 2024 PCN figures: 61,204 PCNs, £2.1m, by street.', ['PCNs by street 2024.xlsx'])],
  ['P08', 'uk-foia', 405, 384, P('Sam Whitaker', 'Wrenmouth Echo', 'journalist'), 'PCNs 2024: numbers and income',
    'Under FOI I would like the total number of PCNs issued in 2024, the income from them, and the ten streets with the most PCNs.',
    R('released', 'Released the 2024 PCN spreadsheet again and the top ten streets. Published to the disclosure log.', ['PCNs by street 2024.xlsx']), true],
  ['P09', 'uk-foia', 160, 142, P('Mark Feeney', null, 'member-of-public'), 'Parking fines issued in 2025 by street',
    'How many penalty charge notices did the council issue in 2025, how much income did they raise, and which streets had the most?',
    R('released', '58,930 PCNs issued in 2025, raising £2.03m, by street. Published to the disclosure log.', ['PCNs by street 2025.xlsx']), true],
  // cyber attacks 2020 to 2024: an earlier round-robin of four, answered together
  ['P10', 'uk-foia', 420, 398, P('Leah Brennan', 'Open Ledger Network', 'journalist'), 'Cyber attacks on the council 2020-2024',
    'Please tell me how many cyber attacks or ransomware incidents the council experienced in each year from 2020 to 2024, whether any ransom was paid, and how much was spent recovering.',
    R('part-released', 'Annual counts of cyber incidents 2020–2024 released; no ransom paid. Recovery costs and attack details withheld.', ['Cyber incidents by year 2020-2024.pdf'], ['FOIA s.31(1)(a) Law enforcement (prevention of crime)'])],
  ['P11', 'uk-foia', 419, 398, P('Owen Price', 'Open Ledger Network', 'journalist'), 'Ransomware and cyber attacks 2020 to 2024',
    'How many cyber attacks, including ransomware, did the council suffer each year from 2020 to 2024? Did it pay any ransom, and what did recovery cost?',
    R('part-released', 'Answered together with the other three requests from the same network (round-robin).', ['Cyber incidents by year 2020-2024.pdf'], ['FOIA s.31(1)(a) Law enforcement (prevention of crime)'])],
  ['P12', 'uk-foia', 418, 398, P('Maya Iqbal', 'Open Ledger Network', 'journalist'), 'Cyber incidents 2020-2024',
    'Please provide the number of cyber incidents (including ransomware attacks) in each year 2020-2024, any ransom paid, and recovery costs.',
    R('part-released', 'Answered together with the other three requests from the same network (round-robin).', ['Cyber incidents by year 2020-2024.pdf'], ['FOIA s.31(1)(a) Law enforcement (prevention of crime)'])],
  ['P13', 'uk-foia', 415, 398, P('Chris Doyle', 'Open Ledger Network', 'journalist'), 'Council cyber attacks, 2020 to 2024',
    'I would like to know how many cyber attacks the council has experienced each year between 2020 and 2024, whether ransoms were paid and the costs of recovery.',
    R('part-released', 'Answered together with the other three requests from the same network (round-robin).', ['Cyber incidents by year 2020-2024.pdf'], ['FOIA s.31(1)(a) Law enforcement (prevention of crime)'])],
  // senior salaries
  ['P14', 'uk-foia', 330, 310, P('Ben Carver', 'TaxPayers Voice', 'campaign'), 'Staff paid over £100,000 in 2024/25',
    'Please list the job titles of all council employees paid more than £100,000 in 2024/25, with salary bands.',
    R('already-published', 'Pointed to the senior salaries page in the Statement of Accounts 2024/25.', ['Statement of Accounts 2024-25, note 31'], ['FOIA s.21 Information accessible by other means'])],
  ['P15', 'uk-foia', 260, 241, P('Alice Morgan', null, 'member-of-public'), 'Senior staff salaries over £100k 2024-25',
    'How many staff earned over £100k in 2024-25, and what are their job titles?',
    R('already-published', 'Pointed to the Statement of Accounts 2024/25, note 31.', ['Statement of Accounts 2024-25, note 31'], ['FOIA s.21 Information accessible by other means'])],
  // potholes: asked twice in 2025, the third request is open (rule of three)
  ['P16', 'uk-foia', 236, 214, P('Ian Fletcher', 'Wrenmouth Cycling Campaign', 'campaign'), 'Pothole compensation claims paid in 2025',
    'How many compensation claims for damage caused by potholes did the council receive in 2025, how many were paid, and what was the total paid out?',
    R('released', '803 pothole damage claims received in 2025, 171 paid, £224,950 paid out.', ['Pothole claims 2025.xlsx'])],
  ['P17', 'uk-foia', 118, 97, P('Rosa Kim', 'Wrenmouth Echo', 'journalist'), 'Pothole damage claims and payouts 2025',
    'Please provide the number of pothole damage compensation claims made against the council in 2025, how many were successful, and how much was paid.',
    R('released', '803 pothole claims in 2025, 171 paid, £224,950 paid out (the same figures as sent before).', ['Pothole claims 2025.xlsx'])],
  // agency staff
  ['P18', 'uk-foia', 500, 478, P('Joel Turner', 'Unison Wrenmouth branch', 'campaign'), 'Agency staff spend 2024',
    'What did the council spend on agency staff in 2024, by directorate, and which agencies were used?',
    R('released', 'Agency staff spend 2024 was £6.8m; breakdown by directorate and agency released.', ['Agency spend 2024.xlsx'])],
  ['P19', 'uk-foia', 300, 262, P('Nadia Hussain', 'Social Care Today', 'journalist'), 'Locum and agency social workers 2024',
    'How much did the council spend on agency and locum social workers in 2024?',
    R('released', '£3.1m on agency and locum social workers in 2024, a subset of the £6.8m agency total.', ['Agency spend 2024.xlsx'])],
  ['P20', 'uk-foia', 205, 183, P('Laura Bell', 'Shelter Wrenmouth', 'campaign'), 'Temporary accommodation spending 2024/25',
    'Please tell me how much the council spent on temporary accommodation, including bed and breakfast, in 2024/25, and how many households were placed in it.',
    R('released', '£4.7m on temporary accommodation in 2024/25 for 612 households; £1.2m of it on B&B.', ['Temporary accommodation 2024-25.xlsx'])],
  ['P21', 'uk-foia', 196, 176, P('Kofi Mensah', 'AI in Government Review', 'researcher'), 'Use of generative AI tools such as ChatGPT or Copilot',
    'Does the council use generative AI tools such as ChatGPT or Microsoft Copilot? Please provide any policy on their use, the number of licences held, and what they cost.',
    R('released', 'Copilot pilot with 120 licences (£36,000 a year); AI use policy v1.2 released. ChatGPT is blocked on council devices.', ['Generative AI use policy v1.2.pdf', 'Copilot licences 2025.xlsx'])],
  ['P22', 'uk-foia', 380, 352, P('Ellie Warren', 'Wrenmouth Echo', 'journalist'), 'Settlement agreements with staff 2020-2025',
    'How many settlement agreements (including non-disclosure agreements) did the council sign with departing staff each year from 2020 to 2025, and what was the total paid?',
    R('part-released', 'Annual numbers and totals released. Amounts for years with fewer than five agreements withheld to protect individuals.', ['Settlement agreements 2020-2025.pdf'], ['FOIA s.40(2) Personal information'])],
  ['P23', 'uk-foia', 150, 128, P('Gareth Lloyd', null, 'member-of-public'), 'Non-disclosure agreements signed with former employees',
    'Please tell me how many NDAs or settlement agreements the council has signed with former employees since 2020 and how much was paid in total.',
    R('part-released', 'Pointed to the settlement agreements answer from earlier in the year; same exemption applied.', ['Settlement agreements 2020-2025.pdf'], ['FOIA s.40(2) Personal information'])],
  ['P24', 'uk-foia', 340, 330, P('Tom Akers', null, 'member-of-public'), 'Councillor allowances 2024/25',
    'How much was each councillor paid in allowances and expenses in 2024/25?',
    R('already-published', 'Pointed to the published Members’ Allowances Scheme payments 2024/25.', ['Members allowances paid 2024-25 (website)'], ['FOIA s.21 Information accessible by other means']), true],
  ['P25', 'uk-foia', 95, 88, P('Megan Price', 'Wrenmouth Student Union', 'member-of-public'), 'Councillors’ allowances and expenses last year',
    'Please send me the allowances and expenses paid to every councillor in the last financial year.',
    R('already-published', 'Pointed to the published councillors’ allowances for 2024/25.', ['Members allowances paid 2024-25 (website)'], ['FOIA s.21 Information accessible by other means'])],
  // environmental information
  ['P26', 'uk-eir', 690, 674, P('Josh Hale', 'Keep Wrenmouth Tidy', 'campaign'), 'Fly-tipping incidents 2023',
    'How many fly-tipping incidents were reported to the council in 2023, and how many led to a fine or prosecution?',
    R('released', '2,412 fly-tipping incidents in 2023; 96 fixed penalty notices and 4 prosecutions.', ['Fly-tipping 2023.xlsx'])],
  ['P27', 'uk-eir', 290, 272, P('Luke Benton', 'St Anne’s Primary PTA', 'member-of-public'), 'Air pollution readings near schools 2024',
    'What were the air quality readings (nitrogen dioxide) at monitoring sites near schools in 2024?',
    R('released', 'Pointed to the 2024 air quality annual status report; school-adjacent sites listed.', ['Air quality annual status report 2024.pdf'])],
  ['P28', 'uk-eir', 365, 346, P('Rita Gomez', null, 'member-of-public'), 'Fly-tipping incidents 2024',
    'How many fly-tipping incidents were reported in 2024, by ward, and how many fixed penalty notices were issued?',
    R('released', '3,412 fly-tipping incidents in 2024 by ward; 211 fixed penalty notices.', ['Fly-tipping 2024 by ward.xlsx'])],
  ['P29', 'uk-eir', 300, 284, P('Josh Hale', 'Keep Wrenmouth Tidy', 'campaign'), 'Fly tipping reports by ward 2024',
    'Please provide the number of fly tipping reports in each ward during 2024 and enforcement action taken.',
    R('released', 'Re-sent the 2024 fly-tipping figures by ward.', ['Fly-tipping 2024 by ward.xlsx'])],
  ['P30', 'uk-eir', 70, 52, P('Rita Gomez', null, 'member-of-public'), 'Fly-tipping in 2025 so far',
    'How many fly-tipping incidents have been reported in 2025, by ward?',
    R('released', '2,960 incidents Jan–Sep 2025 by ward.', ['Fly-tipping 2025 by ward.xlsx'])],
  ['P31', 'uk-foia', 230, 215, P('Ben Carver', 'TaxPayers Voice', 'campaign'), 'Gifts and hospitality register 2024',
    'Please provide the gifts and hospitality register for senior officers for 2024.',
    R('released', 'Register for 2024 released; 46 entries.', ['Gifts and hospitality register 2024.pdf'])],
  ['P32', 'uk-eir', 210, 188, P('Owen Marsh', 'Wrenmouth Climate Action', 'campaign'), 'Energy bills for council buildings 2024/25',
    'What did the council spend on gas and electricity for its own buildings in 2024/25, and how much energy was used?',
    R('released', '£3.9m on gas and electricity in 2024/25; consumption by building released.', ['Energy use by building 2024-25.xlsx'])],
  ['P33', 'uk-foia', 180, 160, P('June Ashby', 'Friends of Wrenmouth Libraries', 'campaign'), 'Library closures and reduced opening hours',
    'Has the council closed any libraries or reduced opening hours since 2023? Please send any reports considered by councillors on this.',
    R('released', 'No closures; hours reduced at 3 branches in 2024. Cabinet report released.', ['Cabinet report: library service review 2024.pdf'])],
  ['P34', 'uk-foia', 140, 122, P('Laura Bell', 'Shelter Wrenmouth', 'campaign'), 'Rough sleeping counts 2025',
    'What were the results of the rough sleeping counts carried out in Wrenmouth in 2025?',
    R('released', 'Snapshot count: 41 people sleeping rough in autumn 2025.', ['Rough sleeping snapshot 2025.pdf'])],
  ['P35', 'uk-foia', 390, 372, P('Ana Popescu', 'Migrant Help Wrenmouth', 'campaign'), 'Spend on translation and interpreting services 2024',
    'How much did the council spend on translation and interpreting services in 2024, and which languages were most requested?',
    R('released', '£412,000 in 2024; top languages Polish, Romanian, Arabic.', ['Translation spend 2024.xlsx'])],
  ['P36', 'uk-foia', 262, 222, P('Peter Shaw', null, 'member-of-public'), 'Interpreter costs 2024',
    'What did the council pay for interpreters and translators in 2024?',
    R('refused', 'Refused on cost: finding every interpreter booking across all directorates would exceed the appropriate limit.', [], ['FOIA s.12 Cost of compliance exceeds the appropriate limit'])],
  ['P37', 'uk-foia', 120, 101, P('Nadia Hussain', 'Social Care Today', 'journalist'), 'Children’s social worker vacancies 2025',
    'How many children’s social worker posts were vacant at the end of each quarter in 2025?',
    R('released', 'Vacancy rate 18–22% across 2025; quarterly figures released.', ['Social worker vacancies 2025.xlsx'])],
  // empty homes: a classic repeat from businesses, refused every time
  ['P38', 'uk-foia', 480, 461, P('Dominic Hart', 'Hart Property Finders Ltd', 'business'), 'List of empty residential properties',
    'Please provide a list of all empty residential properties in Wrenmouth with their addresses and how long they have been empty.',
    R('refused', 'Addresses withheld: publishing them would help squatters and fraud. Total count released.', [], ['FOIA s.31(1)(a) Law enforcement (prevention of crime)'])],
  ['P39', 'uk-foia', 310, 292, P('Kelly Moore', 'Homes Again CIC', 'business'), 'Empty homes in Wrenmouth with addresses',
    'Can you send me the addresses of empty homes in the city, and the length of time each has been vacant?',
    R('refused', 'Refused on the same grounds as the earlier empty homes request.', [], ['FOIA s.31(1)(a) Law enforcement (prevention of crime)'])],
  ['P40', 'uk-foia', 60, 44, P('Dominic Hart', 'Hart Property Finders Ltd', 'business'), 'Vacant dwellings list 2025',
    'Please provide the addresses of all vacant dwellings recorded for council tax as of 2025.',
    R('refused', 'Refused on the same grounds as the earlier requests; count of 1,384 empty homes released.', [], ['FOIA s.31(1)(a) Law enforcement (prevention of crime)'])],
  // business rates credits and public health funerals: published lists, asked constantly
  ['P41', 'uk-foia', 540, 528, P('Steve Rowe', 'Rates Recovery Ltd', 'business'), 'Business rates accounts in credit',
    'Please provide a list of business rates accounts with credit balances, including the company name, property address and amount.',
    R('released', 'Quarterly credit balances list released; company names only.', ['Business rates credits Q1 2024.csv']), true],
  ['P42', 'uk-foia', 350, 343, P('Ivy Chen', 'Refund Partners', 'business'), 'Business rates credit balances list',
    'Could you send me the current list of business rates credit balances with company names and amounts?',
    R('already-published', 'Pointed to the quarterly list in the disclosure log.', ['Business rates credits (disclosure log)'], ['FOIA s.21 Information accessible by other means'])],
  ['P43', 'uk-foia', 80, 74, P('Steve Rowe', 'Rates Recovery Ltd', 'business'), 'Business rates credits 2025',
    'Please send the latest business rates credit balances list.',
    R('already-published', 'Pointed to the disclosure log.', ['Business rates credits (disclosure log)'], ['FOIA s.21 Information accessible by other means'])],
  ['P44', 'uk-foia', 430, 421, P('Aaron Fields', 'Heir Hunters UK', 'business'), 'Public health funerals since 2024',
    'Please provide details of all public health funerals arranged by the council since January 2024: name of the deceased, date of death and estate value.',
    R('released', 'Public health funerals list released (names, date of death); estate values withheld.', ['Public health funerals 2024.xlsx'], ['FOIA s.31(1)(a) Law enforcement (prevention of crime)']), true],
  ['P45', 'uk-foia', 200, 195, P('Lena Ford', 'Probate Researchers Ltd', 'business'), 'Public health funerals list',
    'Please send me your list of public health funerals with the names and dates of death.',
    R('already-published', 'Pointed to the public health funerals list in the disclosure log.', ['Public health funerals (disclosure log)'], ['FOIA s.21 Information accessible by other means'])],
  ['P46', 'uk-foia', 170, 150, P('Harry Quinn', 'Big Brother Watchers', 'campaign'), 'Number of CCTV cameras operated by the council',
    'How many CCTV cameras does the council operate, where are they, and how much did the system cost to run in 2024/25?',
    R('part-released', '312 cameras; running cost £640,000 in 2024/25. Exact locations withheld.', ['CCTV summary 2025.pdf'], ['FOIA s.31(1)(a) Law enforcement (prevention of crime)'])],
  ['P47', 'uk-foia', 110, 95, P('Harry Quinn', 'Big Brother Watchers', 'campaign'), 'Facial recognition technology',
    'Does the council use or plan to use live facial recognition technology? Please provide any assessments.',
    R('not-held', 'The council does not use facial recognition and holds no assessments.')],
  ['P48', 'uk-foia', 280, 241, P('Kieran Walsh', 'Software Pricing Insight', 'business'), 'Microsoft licence costs',
    'What does the council pay for Microsoft software licences each year, and when does the current agreement end?',
    R('part-released', 'Annual Microsoft licence spend £1.12m; agreement ends March 2027. Unit prices withheld.', ['Microsoft EA summary.pdf'], ['FOIA s.43(2) Commercial interests'])],
  ['P49', 'uk-foia', 230, 205, P('Ellie Warren', 'Wrenmouth Echo', 'journalist'), 'Spend on external solicitors 2024',
    'How much did the council spend on external solicitors and barristers in 2024?',
    R('released', '£1.9m on external legal advice in 2024.', ['External legal spend 2024.xlsx'])],
  ['P50', 'uk-foia', 160, 140, P('Carla Diaz', 'Child Food Poverty Alliance', 'campaign'), 'Free school meals take-up 2025',
    'How many pupils are eligible for free school meals in Wrenmouth schools and how many take them up?',
    R('released', '9,840 eligible; take-up 81% in summer term 2025.', ['FSM take-up 2025.xlsx'])],
  ['P51', 'uk-foia', 130, 91, P('Paul Grant', 'SEND Parents Wrenmouth', 'campaign'), 'SEN home to school transport spending',
    'What has the council spent on home to school transport for children with special educational needs each year since 2022?',
    R('released', 'SEN transport: £8.2m (2022/23), £9.6m (2023/24), £11.4m (2024/25).', ['SEN transport spend.xlsx'])],
  ['P52', 'uk-eir', 100, 84, P('Rhiannon Lewis', 'Friends of Riverside Park', 'campaign'), 'Tree felling in Riverside Park',
    'Please provide any surveys, reports or decisions about felling trees in Riverside Park in 2025.',
    R('released', 'Arboricultural survey (ash dieback) and felling decision notice released.', ['Riverside Park tree survey 2025.pdf'])],
  ['P53', 'uk-foia', 90, 72, P('Neil Patel', 'EV Owners Club', 'member-of-public'), 'Electric vehicle charging points',
    'How many public electric vehicle charging points has the council installed, and how many more are planned by 2027?',
    R('released', '186 public chargepoints installed; 400 more planned by 2027.', ['EV infrastructure plan 2025.pdf'])],
  ['P54', 'uk-foia', 380, 362, P('Olivia Grant', 'Debt Advice Wrenmouth', 'campaign'), 'Council tax arrears 2023/24',
    'How many households were in council tax arrears at the end of 2023/24 and how many were referred to enforcement agents?',
    R('released', '14,200 households in arrears; 3,950 referrals to enforcement agents.', ['Council tax arrears 2023-24.xlsx'])],
  ['P55', 'uk-foia', 65, 47, P('Olivia Grant', 'Debt Advice Wrenmouth', 'campaign'), 'Council tax arrears 2024/25',
    'How many households were in council tax arrears at the end of 2024/25 and how many were referred to bailiffs?',
    R('released', '15,050 households in arrears; 4,310 referrals.', ['Council tax arrears 2024-25.xlsx'])],
  ['P56', 'uk-foia', 55, 39, P('Grace Liu', 'Wrenmouth Drivers Forum', 'campaign'), 'Bus lane fines 2025',
    'How many bus lane penalty notices did each bus lane camera issue in 2025?',
    R('released', 'Bus lane PCNs by camera for 2025 released.', ['Bus lane PCNs 2025.xlsx'])],
  ['P57', 'uk-foia', 45, 31, P('Harry Quinn', 'Big Brother Watchers', 'campaign'), 'Council use of drones',
    'Does the council own or hire drones? Please provide flight logs and the purposes they were used for.',
    R('not-held', 'The council does not own or hire drones; no flight logs held.')],
  ['P58', 'uk-foia', 270, 251, P('Joel Turner', 'Unison Wrenmouth branch', 'campaign'), 'Staff sickness absence 2024',
    'What was the average number of sick days per employee in 2024, and the top causes of sickness absence?',
    R('released', '10.4 days per employee in 2024; mental health the top cause.', ['Sickness absence 2024.pdf'])],
  ['P59', 'uk-foia', 40, 26, P('Ben Carver', 'TaxPayers Voice', 'campaign'), 'Mayor’s car and chauffeur costs',
    'How much does the mayoral car and chauffeur cost the council each year?',
    R('released', '£48,300 a year including lease, fuel and the driver’s salary.', ['Mayoral car costs.pdf'])],
  ['P60', 'uk-eir', 35, 22, P('Nora Blake', null, 'member-of-public'), 'Gritting routes for winter 2025/26',
    'Which roads are on the council’s gritting routes this winter and how much grit salt does it hold?',
    R('released', 'Gritting route map and salt stock (9,500 tonnes) released and published.', ['Winter service plan 2025-26.pdf']), true],
];

// ---- Open requests -----------------------------------------------------------------------------------------------
// id, law, received (days ago), requester, title, text, clock events [{ type, ago, kind? }]

const RR_TEXT = [
  'Please tell me how many cyber attacks or ransomware incidents the council experienced in each year from 2021 to 2025, whether any ransom was paid, and how much was spent recovering.',
  'How many cyber attacks, including ransomware, did the council suffer each year from 2021 to 2025? Did it pay any ransom, and what did recovery cost?',
  'Please provide the number of cyber incidents (including ransomware attacks) in each year 2021-2025, any ransom paid, and recovery costs.',
  'I would like to know how many cyber attacks the council has experienced each year between 2021 and 2025, whether ransoms were paid and the costs of recovery.',
];
const RR_PEOPLE = [
  P('Leah Brennan', 'Open Ledger Network', 'journalist'),
  P('Owen Price', 'Open Ledger Network', 'journalist'),
  P('Maya Iqbal', 'Open Ledger Network', 'journalist'),
  P('Chris Doyle', 'Open Ledger Network', 'journalist'),
  P('Sofia Marsh', 'Northern Ledger', 'journalist'),
  P('Ravi Chandra', 'Ledger Cymru', 'journalist'),
  P('Imogen Hale', 'South Coast Ledger', 'journalist'),
  P('Tariq Aziz', 'Ledger Midlands', 'journalist'),
  P('Bethan Ellis', 'Open Ledger Network', 'journalist'),
  P('Callum Reid', 'Ledger Scotland', 'journalist'),
  P('Anika Shah', 'Open Ledger Network', 'journalist'),
  P('Will Turner', 'East Ledger', 'journalist'),
];
const RR_TITLES = ['Cyber attacks on the council 2021-2025', 'Ransomware and cyber attacks 2021 to 2025', 'Cyber incidents 2021-2025', 'Council cyber attacks, 2021 to 2025'];

export const ROUND_ROBIN = RR_PEOPLE.map((p, i) => [`R${String(i + 1).padStart(2, '0')}`, 'uk-foia', 13 - Math.floor(i / 2), p, RR_TITLES[i % 4], RR_TEXT[i % 4], []]);

export const OPEN = [
  ['O01', 'uk-foia', 2, P('Jess Okafor', 'Wrenmouth Echo', 'journalist'), 'All consultant contracts signed in 2025',
    'Please provide a list of all consultancy contracts signed by the council in 2025, with the supplier, what each contract is for, its start and end date, and its value.', []],
  ['O02', 'uk-foia', 25, P('Hannah Ruiz', 'Wrenmouth Echo', 'journalist'), 'Spending on external consultants 2025/26',
    'Please provide the total amount the council has spent on external consultants and consultancy firms in the financial year 2025/26 so far, broken down by supplier and by department.', []],
  ['O03', 'uk-foia', 4, P('Marcus Bell', 'Wrenmouth Motorists Association', 'campaign'), 'Pothole compensation payouts in 2025',
    '1. How many compensation claims for pothole damage to vehicles did the council receive in 2025, how many did it pay, and what was the total paid out?\n2. How many potholes were reported in 2025?\n3. How many were repaired within the target time?', []],
  ['O04', 'uk-foia', 6, P('Yusuf Karim', null, 'member-of-public'), 'Parking fines in 2025 by street',
    'Can you tell me how many parking fines (PCNs) were issued in 2025 and which streets had the most?', []],
  ['O05', 'uk-foia', 23, P('Kofi Mensah', 'AI in Government Review', 'researcher'), 'Council use of ChatGPT and Copilot',
    'Does the council use generative AI tools like ChatGPT or Copilot? Please send the policy on their use, how many licences you hold and the cost.', []],
  ['O06', 'uk-foia', 22, P('Laura Bell', 'Shelter Wrenmouth', 'campaign'), 'Temporary accommodation spending 2025/26',
    'How much has the council spent on temporary accommodation, including bed and breakfast, in 2025/26 so far, and how many households are in it?',
    [{ type: 'extension', kind: 'pit', ago: 3 }]],
  ['O07', 'uk-foia', 3, P('Lena Ford', 'Probate Researchers Ltd', 'business'), 'Latest public health funerals',
    'Please send me the latest list of public health funerals arranged by the council, with names and dates of death.', []],
  ['O08', 'uk-foia', 12, P('Nate Rowley', null, 'member-of-public'), 'Leisure centre contract with Brightwater Leisure',
    'Please send a copy of the contract between the council and Brightwater Leisure for running Kingsmead Leisure Centre, including the management fee.',
    [{ type: 'clarification-requested', ago: 8 }]],
  ['O09', 'uk-eir', 36, P('Dr Fatima Sheikh', 'Clean Air Wrenmouth', 'campaign'), 'Air quality monitoring results 2025',
    'Please provide nitrogen dioxide (NO2) and PM2.5 monitoring results for every monitoring site in Wrenmouth for 2025.', []],
  ['O10', 'uk-foia', 27, P('June Ashby', 'Friends of Wrenmouth Libraries', 'campaign'), 'Library opening hours from April 2027',
    'Are there plans to change library opening hours from April 2027? Please send any draft proposals or consultation plans.', []],
];

// Earlier round-robin: answered once (P10) and sent to all four.
export const PAST_GROUPS = { P10: 'P10', P11: 'P10', P12: 'P10', P13: 'P10' };

// The team's own history with the suggestions: answers they reused, and two they turned down (agency social workers
// are not all agency staff; a 2025 empty-homes list is not the old one). The desk adds these up as "officers confirmed".
export const PAST_REUSED = { P02: 'P01', P04: 'P03', P07: 'P06', P08: 'P06', P15: 'P14', P17: 'P16', P23: 'P22', P25: 'P24', P29: 'P28', P36: 'P35', P39: 'P38', P42: 'P41', P43: 'P42', P45: 'P44' };
export const PAST_REJECTED = { P19: 'P18', P40: 'P38' };

/** Calendar date `ago` days before `today` (YYYY-MM-DD). */
export function daysAgo(today, ago) {
  const t = Date.parse(`${today}T00:00:00Z`) - ago * 864e5;
  return new Date(t).toISOString().slice(0, 10);
}

/** The whole world as plain request records, dated relative to `today`. Used by the seeder, the sandbox and tests. */
export function scenarioRequests(today) {
  const past = PAST.map(([id, law, rec, ans, requester, title, text, release, publish]) => ({
    id, law, title, text, requester, open: false,
    received: daysAgo(today, rec),
    answeredAt: daysAgo(today, ans),
    release: { ...release, answeredAt: daysAgo(today, ans) },
    publish: !!publish,
    ...(PAST_REUSED[id] ? { reusedFrom: PAST_REUSED[id] } : {}),
    ...(PAST_REJECTED[id] ? { rejected: PAST_REJECTED[id] } : {}),
    ...(PAST_GROUPS[id] ? { group: PAST_GROUPS[id], ...(PAST_GROUPS[id] !== id ? { answeredFrom: PAST_GROUPS[id] } : {}) } : {}),
  }));
  const open = [...OPEN, ...ROUND_ROBIN].map(([id, law, rec, requester, title, text, events]) => ({
    id, law, title, text, requester, open: true,
    received: daysAgo(today, rec),
    events: events.map((e) => ({ type: e.type, at: daysAgo(today, e.ago), ...(e.kind ? { kind: e.kind } : {}) })),
  }));
  return [...past, ...open];
}
