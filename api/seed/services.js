// DRAFT service copy, extended from the text on the current pawilventures.com pages.
// Pawil Ventures must review it. It deliberately states no warranties, prices,
// certifications or years of experience: add those in the dashboard once confirmed.

const list = (items) => `<ul>${items.map((i) => `<li>${i}</li>`).join('')}</ul>`;
const paras = (items) => items.map((i) => `<p>${i}</p>`).join('');
const heads = (items) => items.map(([h, t]) => `<h3>${h}</h3><p>${t}</p>`).join('');

const build = ({ answer, intro, scope, who, steps, choices, choicesTitle, budget, prepare }) => [
  `<p><strong>${answer}</strong></p>`, paras(intro),
  '<h2>What the service covers</h2>', list(scope),
  '<h2>Who it is for</h2>', paras(who),
  '<h2>How we work, step by step</h2>', heads(steps),
  `<h2>${choicesTitle}</h2>`, heads(choices),
  '<h2>What affects cost and timeline</h2>', paras(['Every site is different, so we price from the actual scope and not from a fixed list. These factors usually matter most:']), list(budget),
  '<h2>How to prepare for your first meeting</h2>', paras(['You do not need to have everything ready. The more of the following you can share, the sooner we can give you a useful answer:']), list(prepare),
].join('\n');

const commonSteps = {
  visit: ['1. Enquiry and site visit', 'Tell us what you need through the quote form, WhatsApp or a phone call. We arrange a site visit or consultation to see the conditions, take measurements and understand your priorities.'],
  quote: ['2. Scope and quotation', 'We set out what is included, what is not, and the assumptions behind the price, so you can compare like with like and ask questions before committing.'],
  handover: ['5. Inspection and handover', 'We walk through the finished work with you, record anything that needs attention and agree how it will be closed before sign-off.'],
};

export const services = [
  {
    slug: 'building-contractor',
    title: 'Building Contractor in Nairobi',
    excerpt: 'Residential, commercial and large-scale construction managed from design and permits through to finishing.',
    seo_title: 'Building Contractor in Nairobi | Pawil Ventures',
    seo_description: 'Residential and commercial building in Nairobi and across Kenya, from design and approvals to finishing. Request a quote from Pawil Ventures.',
    body: build({
      answer: 'Pawil Ventures is a building contractor serving Nairobi, Kitengela and other parts of Kenya, managing homes and commercial buildings from early design and permits through to finishing.',
      intro: ['Whether you need a family home, a commercial building or a larger development, our team manages each stage of the process with precision and clear communication. We aim to deliver work that is attractive, safe, durable and functional.', 'Working with one contractor across the stages means fewer gaps between trades, one point of contact for questions, and decisions that take both the design and the site into account.'],
      scope: ['New homes, including bungalows, maisonettes and multi-unit residential buildings', 'Commercial buildings, shops and warehouses', 'Extensions and expansion of existing buildings', 'Coordination of design, drawings and statutory approvals', 'Substructure, superstructure, roofing and finishes', 'External works such as paving, drainage and boundary elements'],
      who: ['Homeowners building on their own plot, including clients who live away from the site or outside Kenya and need regular, documented updates.', 'Business owners and investors who need a building completed to an agreed scope, with coordination handled in one place.'],
      steps: [commonSteps.visit, commonSteps.quote, ['3. Drawings and approvals', 'Before work begins, we help coordinate the drawings and the approvals the project needs. Requirements vary by county and building type, and typically involve the county government and the National Construction Authority (NCA).'], ['4. Construction and progress updates', 'We sequence materials, labour and inspections, and keep you informed of progress and of any decision that affects cost or time before it is acted on.'], commonSteps.handover],
      choicesTitle: 'Materials and construction choices',
      choices: [['Structure and walling', 'Foundation and walling choices depend on soil conditions, the structural design and your budget. We explain the trade-offs between options rather than assuming one fits every plot.'], ['Roofing', 'Roof form and covering affect appearance, cost, water drainage and maintenance. These are best agreed during design, not on site.'], ['Finishes', 'Tiles, joinery, paint and fittings are where budgets most often drift. Agreeing a finishing schedule early gives you control.']],
      budget: ['Floor area, number of storeys and design complexity', 'Soil conditions, slope and site access', 'Finishing level and material specification', 'Water, power and drainage connections', 'Approval timelines and the weather during groundworks'],
      prepare: ['Plot location and size, with ownership documents where available', 'Any existing drawings or a design you like', 'Your target budget range and preferred start date', 'A list of rooms and must-have features'],
    }),
    faqs: [
      { question: 'Can you build if I already have drawings?', answer: 'Yes. Share your drawings with the quote request. We review them with you and point out anything that needs clarification before pricing.' },
      { question: 'Do you only work in Nairobi?', answer: 'No. Our project portfolio includes work in Nairobi, Kajiado, Kiambu and other counties. Tell us where your site is.' },
      { question: 'How do I get a price?', answer: 'Use the Get a Quote form and attach any drawings. We confirm the scope, usually after a site visit, before issuing a quotation.' },
    ],
  },
  {
    slug: 'civil-engineering',
    title: 'Civil Engineering Services',
    excerpt: 'Planning, design and execution of roads, drainage, water supply and other infrastructure.',
    seo_title: 'Civil Engineering Services in Kenya | Pawil Ventures',
    seo_description: 'Roads, drainage, water supply and related infrastructure, from feasibility to construction supervision. Talk to Pawil Ventures.',
    body: build({
      answer: 'Pawil Ventures provides civil engineering services in Kenya, covering the planning, design and execution of infrastructure such as roads, bridges, drainage systems and water supply networks.',
      intro: ['Our engineers and technicians work with you to understand the goals, budget and timeline of the project. Support can run from early feasibility studies to detailed design and construction supervision.', 'Our focus is on infrastructure that performs well over the long term, improves safety and connectivity, and limits environmental impact.'],
      scope: ['Feasibility studies and site assessment', 'Access roads, parking areas and paving', 'Stormwater and foul drainage', 'Water supply networks and storage-related works', 'Bridges, culverts and retaining structures', 'Construction supervision and quality checks'],
      who: ['Developers preparing estates or commercial sites that need roads, drainage and water before or alongside building work.', 'Institutions, businesses and property owners upgrading existing infrastructure that floods, cracks or no longer copes with demand.'],
      steps: [commonSteps.visit, commonSteps.quote, ['3. Investigation and design', 'Design starts from site information: levels, ground conditions, existing services and expected loads. We identify which approvals and specialist inputs apply.'], ['4. Construction and supervision', 'Work is executed and checked against the design, with changes recorded and agreed before they are built.'], commonSteps.handover],
      choicesTitle: 'Engineering considerations',
      choices: [['Water management', 'Most long-term damage to roads and structures is linked to water. Falls, outlets and discharge points need to be resolved in design.'], ['Ground conditions', 'Soils such as black cotton, which is common in parts of Kajiado and Nairobi, swell and shrink with moisture and influence foundation and pavement design.'], ['Quality control', 'Compaction, concrete and materials need checking while the work is open. Defects found after covering up are far more costly to correct.']],
      budget: ['Length, area or capacity of the works', 'Ground conditions and level differences', 'Existing services that must be protected or moved', 'Environmental and county approval requirements', 'Material haulage distance and seasonal weather'],
      prepare: ['Site location and a survey plan if you have one', 'A description of the problem or the intended development', 'Photos, especially of flooding or damage', 'Any earlier engineering reports or drawings'],
    }),
    faqs: [
      { question: 'Do you offer design only, or construction as well?', answer: 'Tell us which you need. Support can cover feasibility, detailed design, construction and supervision, agreed in the scope.' },
      { question: 'Can you look at an existing drainage problem?', answer: 'Yes. Send photos with your enquiry and describe when the problem happens, so we can plan the site visit.' },
    ],
  },
  {
    slug: 'construction-management',
    title: 'Construction Management',
    excerpt: 'Planning, scheduling, cost control and coordination from inception to handover.',
    seo_title: 'Construction Management in Nairobi | Pawil Ventures',
    seo_description: 'Planning, scheduling, cost control and contractor coordination for projects in Nairobi and beyond. Speak to Pawil Ventures.',
    body: build({
      answer: 'Construction management means one team plans, schedules, coordinates and monitors your project from inception to handover, so that you can focus on your own priorities.',
      intro: ['Our role covers planning, scheduling, resource allocation and cost control, together with coordination between contractors, suppliers and other stakeholders.', 'We aim to identify risks early, report transparently and keep you able to see progress at every stage, whether the project is a small renovation or a larger development.'],
      scope: ['Project planning and work programme', 'Budget tracking and cost control', 'Coordination of contractors, suppliers and consultants', 'Procurement planning and material scheduling', 'Quality and safety monitoring', 'Progress reporting and handover documentation'],
      who: ['Owners who have several contractors or suppliers and need one party to keep them aligned.', 'Clients who cannot visit the site often and want dependable written updates with photographs.'],
      steps: [['1. Project review', 'We review your drawings, bill of quantities, budget and current status to find gaps and risks.'], ['2. Management plan', 'We agree roles, the work programme, approval limits, reporting rhythm and how variations are handled.'], ['3. Procurement and mobilisation', 'We help sequence purchases and subcontracts so that materials arrive when needed without tying up cash too early.'], ['4. Site control and reporting', 'We track progress, quality and cost against the plan and raise issues with options while there is still time to act.'], ['5. Close-out', 'We coordinate snagging, final accounts and the handover of documents.']],
      choicesTitle: 'The controls that matter',
      choices: [['Bill of quantities', 'A BOQ breaks the work into measured items. It supports fair pricing, purchasing and payment valuation.'], ['Written variations', 'Changes are normal. Pricing and approving them in writing first prevents disputes at the end.'], ['Stage inspections', 'Checking foundations, reinforcement, services and waterproofing before they are covered protects the whole investment.']],
      budget: ['Project size and expected duration', 'How often site supervision is needed', 'Number of contractors and suppliers to coordinate', 'Completeness of drawings and the BOQ', 'Site location and reporting requirements'],
      prepare: ['Drawings, approvals and any BOQ', 'Existing contracts and quotations', 'Your budget and key dates', 'A summary of work done and concerns so far'],
    }),
    faqs: [
      { question: 'Can you take over a project that has already started?', answer: 'We can review it. We start by documenting the current state, outstanding work and commitments before agreeing a management scope.' },
      { question: 'How will I know what is happening on site?', answer: 'The reporting format and frequency are agreed at the start and included in the scope.' },
    ],
  },
  {
    slug: 'interior-design',
    title: 'Interior Design in Nairobi',
    excerpt: 'Homes, offices, retail and hospitality interiors, from concept to installation, including shop fit-outs.',
    seo_title: 'Interior Design and Shop Fit-Outs Nairobi | Pawil',
    seo_description: 'Interior design and fit-outs for homes, offices and shops in Nairobi, from concept to installation. See our work and request a quote.',
    body: build({
      answer: 'Pawil Ventures designs and fits out homes, offices, shops and hospitality spaces in Nairobi, taking each interior from concept development to final installation.',
      intro: ['We work closely with you to understand your style, needs and vision, so the finished space reflects your personality or brand while improving comfort and use.', 'Our recent work includes retail shop refurbishment and fit-out concepts at Hazina Trade Centre in Nairobi CBD.'],
      scope: ['Concept design and visualisation', 'Space planning and layout', 'Shop and showroom fit-outs', 'Ceilings, feature walls, counters and display joinery', 'Lighting layout and finishes', 'Supervision and installation'],
      who: ['Retailers and business owners who want a space that presents products well and supports their brand.', 'Homeowners and office occupiers who want a more practical, comfortable and coherent interior.'],
      steps: [commonSteps.visit, commonSteps.quote, ['3. Concept and visualisation', 'We develop the layout and look, and use visualisations where they help you decide before materials are bought.'], ['4. Fit-out', 'We coordinate partitions, ceilings, electrical work, joinery and finishes in the right order, taking building rules and trading hours into account.'], commonSteps.handover],
      choicesTitle: 'Design decisions to make early',
      choices: [['Lighting', 'Layered lighting, general, accent and display, changes how a space feels and how products look.'], ['Durability', 'Floors, counters and shelving in busy commercial spaces need finishes that withstand daily use and cleaning.'], ['Brand and flow', 'The entrance, counter and sightlines shape the first impression and how people move through the space.']],
      budget: ['Floor area and condition of the existing space', 'Amount of custom joinery', 'Material and lighting specification', 'Electrical, plumbing or structural changes', 'Landlord rules on access, noise and working hours'],
      prepare: ['Photos and approximate measurements', 'Your brand materials for commercial spaces', 'Images of interiors you like', 'Target opening or move-in date'],
    }),
    faqs: [
      { question: 'Can I see the design before work starts?', answer: 'Visualisations can be included in the scope. Several of our portfolio projects show design previews.' },
      { question: 'Do you fit out small shops?', answer: 'Yes. Tell us the size and location of the unit and what you sell.' },
    ],
  },
  {
    slug: 'land-development',
    title: 'Land Development in Kenya',
    excerpt: 'Turning raw land into planned, serviced and build-ready sites.',
    seo_title: 'Land Development Services in Kenya | Pawil Ventures',
    seo_description: 'Planning, approvals, site preparation, utilities and roads that turn raw land into build-ready sites in Kenya.',
    body: build({
      answer: 'Land development turns raw land into a planned, functional and build-ready site. Pawil Ventures manages the stages from initial concept to infrastructure installation.',
      intro: ['Our work includes planning and zoning approvals, site preparation, utility connections and road construction. We work with local authorities, surveyors and engineers so that developments meet regulations and client expectations.', 'Good early planning supports efficient land use, safety, environmental responsibility and long-term value.'],
      scope: ['Concept planning and site assessment', 'Coordination of surveys', 'Planning and zoning approvals', 'Clearing, grading and site preparation', 'Access roads and drainage', 'Water, power and sanitation connections'],
      who: ['Landowners and investors planning residential estates, commercial complexes or industrial parks.', 'Families and groups preparing a larger parcel for phased construction.'],
      steps: [['1. Land and objectives review', 'We discuss your goals and review the location, access and available documents.'], ['2. Surveys and feasibility', 'Surveys and site studies identify constraints such as slope, drainage paths, soils and access to services. Land ownership and legal due diligence should be confirmed with a qualified advocate.'], ['3. Planning and approvals', 'We help coordinate the professionals and submissions needed. Depending on the project, this can include county planning approval and environmental licensing through NEMA.'], ['4. Site works and infrastructure', 'Preparation, roads, drainage and utility works are sequenced so that later construction is not obstructed.'], ['5. Handover', 'We review the completed works and hand over the agreed records.']],
      choicesTitle: 'Planning priorities',
      choices: [['Access', 'Road width, gradient and connection to the public road determine how usable each part of the site is.'], ['Drainage', 'Water must have a safe route off the site without harming neighbours.'], ['Phasing', 'Building infrastructure in stages can align spending with sales or construction plans.']],
      budget: ['Size, slope and ground conditions', 'Distance to water, power and sewer', 'Length of internal roads and drains', 'Professional studies and approval fees', 'Phasing of the works'],
      prepare: ['Title or land documents you can share', 'Location and approximate size', 'Survey plan if available', 'What you hope to build and by when'],
    }),
    faqs: [
      { question: 'Do you sell land?', answer: 'This service is about developing land you own or control. Please confirm ownership and legal matters with your advocate.' },
      { question: 'Which approvals will I need?', answer: 'It depends on the county, the use and the scale. We identify the likely requirements during the initial review.' },
    ],
  },
  {
    slug: 'renovations-alterations',
    title: 'Renovations and Alterations',
    excerpt: 'From minor repairs and cosmetic upgrades to structural changes for homes, offices and shops.',
    seo_title: 'Renovation Contractor in Nairobi | Pawil Ventures',
    seo_description: 'Home, office, shop and industrial renovations in Nairobi, from repairs to structural alterations. Request a site visit.',
    body: build({
      answer: 'Pawil Ventures renovates and alters existing buildings in Nairobi and beyond, from minor repairs and cosmetic upgrades to major structural changes.',
      intro: ['We work with you to understand your goals, budget and timeline, so the result meets practical and visual expectations.', 'We serve homes, offices, retail spaces and industrial facilities, and aim to respect the integrity of the existing building while adding lasting value.'],
      scope: ['Repairs and refurbishment', 'Layout changes, partitions and extensions', 'Kitchen, bathroom and room upgrades', 'Shop and office refurbishment', 'Warehouse and industrial renovations', 'Painting, flooring, ceilings and finishes'],
      who: ['Owners modernising an older home or preparing a property for tenants.', 'Businesses refreshing premises or adapting a unit to a new use.'],
      steps: [commonSteps.visit, commonSteps.quote, ['3. Investigation and planning', 'We look for hidden issues such as damp, weak elements or old wiring. Structural changes are assessed by qualified professionals, with approvals where required.'], ['4. Works', 'We plan the sequence to limit disruption, particularly where people continue to live or trade in the building.'], commonSteps.handover],
      choicesTitle: 'Renovate wisely',
      choices: [['Fix causes first', 'Repair leaks and damp before new finishes are applied, otherwise the damage returns.'], ['Structure', 'Never remove a wall or add a floor load without a structural assessment.'], ['Contingency', 'Existing buildings can hide surprises. A contingency allowance helps you absorb them calmly.']],
      budget: ['Age and condition of the building', 'Extent of demolition and structural work', 'Plumbing and electrical upgrades', 'Finish specification', 'Whether the space stays occupied'],
      prepare: ['Photos of the areas to be changed', 'Any original drawings', 'Your priorities, ranked', 'Dates when access is possible'],
    }),
    faqs: [
      { question: 'Is it cheaper to renovate or rebuild?', answer: 'It depends on the structure and how much must change. A site assessment is the reliable way to compare. Our blog also has a guide on this question.' },
      { question: 'Can we stay in the building during works?', answer: 'Often for limited works, but safety comes first. We discuss phasing and access during planning.' },
    ],
  },
  {
    slug: 'waterproofing',
    title: 'Waterproofing Solutions in Kenya',
    excerpt: 'Assessment, design and application of waterproofing for roofs, walls, basements, foundations and pools.',
    seo_title: 'Waterproofing Contractor in Kenya | Pawil Ventures',
    seo_description: 'Waterproofing for roofs, basements, walls, foundations and pools in Nairobi and across Kenya. Book a leak assessment.',
    body: build({
      answer: 'Pawil Ventures assesses, designs and applies waterproofing for roofs, walls, basements, foundations and swimming pools, on both new buildings and existing structures.',
      intro: ['Water intrusion damages finishes, encourages mould and can affect structural elements over time. Waterproofing protects against it and helps reduce maintenance costs.', 'Our team works with you from the first site inspection through material selection to final application. Our portfolio includes roof and gutter waterproofing, and basement waterproofing at Muumbi House, Kasarani.'],
      scope: ['Leak and damp inspection', 'Flat roofs, balconies and terraces', 'Gutters and roof junctions', 'Basements and retaining walls', 'Foundations and wet areas', 'Swimming pools and water-retaining structures'],
      who: ['Property owners and managers dealing with leaks, damp patches, peeling paint or standing water.', 'Builders and developers who want protection designed in before surfaces are covered.'],
      steps: [['1. Inspection', 'We look at where water appears and trace where it is likely to be entering. These are not always the same place.'], ['2. Diagnosis and quotation', 'We explain the likely cause, the proposed system, the preparation needed and what is excluded.'], ['3. Surface preparation', 'Cleaning, crack repair, correcting falls and treating joints and pipe penetrations determine how well any system performs.'], ['4. Application and testing', 'The system is applied in line with the manufacturer instructions, including curing time. Where practical, it is water tested before it is covered.'], commonSteps.handover],
      choicesTitle: 'Common waterproofing systems',
      choices: [['Sheet membranes', 'Torch-applied or self-adhesive sheets are widely used on flat roofs and below ground. Laps and edges need careful detailing.'], ['Liquid-applied membranes', 'These form a seamless layer that suits complex shapes, penetrations and many wet areas.'], ['Cementitious coatings', 'Often used on concrete and masonry in wet areas and water-retaining structures. The right product depends on movement and water pressure.']],
      budget: ['Area and number of joints and penetrations', 'Condition of the existing surface', 'Whether old finishes or membranes must be removed', 'Type of system and access to the area', 'Drying conditions and weather'],
      prepare: ['Photos of leaks and damp areas', 'When the problem appears, such as during or after rain', 'Details of earlier repairs', 'Roof or basement drawings if available'],
    }),
    faqs: [
      { question: 'Can you stop a leak without removing the whole roof?', answer: 'Sometimes a targeted repair is enough. That can only be judged after inspecting the cause and the condition of the existing system.' },
      { question: 'When is the best time to waterproof?', answer: 'Dry conditions make preparation and curing easier, so it is wise to inspect before the rains. Urgent leaks should be assessed as soon as possible.' },
    ],
  },
];
