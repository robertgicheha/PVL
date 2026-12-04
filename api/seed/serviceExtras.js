// Extra sections that bring each service page to the 800 to 1,200 word range the audit asks for (issue 12).
// Like the rest of the service copy this is a DRAFT for Pawil to review. It states no prices, warranties,
// certifications or years of experience. Projects named here are in Pawil's own portfolio.

const list = (items) => `<ul>${items.map((i) => `<li>${i}</li>`).join('')}</ul>`;

export const extrasHtml = ({ quality, mistakes, proof }) => [
  '<h2>Quality checks we apply</h2>', '<p>Good results come from checking the work as it happens, not only at the end. On every job we aim to:</p>', list(quality),
  '<h2>Common mistakes we help you avoid</h2>', list(mistakes),
  '<h2>Our work in this area</h2>', `<p>${proof}</p>`,
  '<h2>Why work with Pawil Ventures</h2>',
  list(['One accountable team from the first visit to handover, so you are not coordinating several contractors yourself.',
    'A written scope before work starts, so everyone knows what is included.',
    'A local office at Janla Building on Namanga Road, Kitengela, with projects in Nairobi, Kitengela, Thika, Kitale and other counties.',
    'A portfolio you can inspect, with the stage of each project stated honestly.',
    'Every enquiry receives a reference number and a named follow-up by phone, email or WhatsApp.']),
  '<p>Ready to start? <a href="/get-a-quote">Request a free quote</a> or <a href="/book-a-visit">book a site visit</a>, and see the <a href="/locations">areas we serve</a>.</p>',
].join('\n');

export const extras = {
  'building-contractor': {
    quality: ['Confirm levels, setting-out and dimensions against the drawings before foundations are cast.', 'Check reinforcement, formwork and concrete placing before each pour, and cure concrete properly afterwards.', 'Inspect walling, lintels and roof structure for alignment and fixings before finishes cover them.', 'Test plumbing and electrical runs before they are plastered over.', 'Record progress with dated photographs so you can follow the build from anywhere.'],
    mistakes: ['Starting before the drawings, approvals and scope are agreed in writing.', 'Choosing materials on price alone without checking they suit the site and the design.', 'Leaving drainage, waterproofing and the compound until the end, when they are hardest to fix.', 'Paying ahead of progress instead of agreeing stages tied to completed work.', 'Changing the design mid-build without agreeing the effect on cost and time.'],
    proof: 'Our portfolio includes homes and commercial work in Nairobi, Kitengela, Thika, Kitale and other counties, among them a four-bedroom maisonette in Milimani, Kitengela, a residential flat on Deliverance Road, a four-bedroom residence at Thika Greens Estate and a three-bedroom bungalow in Naivasha. Browse the <a href="/projects">projects</a> to see the stage each one has reached.',
    faqs: [
      { question: 'Do you handle approvals for building projects?', answer: 'We help coordinate the drawings and the approvals your project needs. Requirements differ by county and building type, and the owner and the professionals who sign the drawings remain responsible for submissions.' },
      { question: 'Can I follow the build if I live outside Kenya?', answer: 'Yes. We send dated progress updates with photographs and agree a regular call or message schedule, so you can see the work and approve stages remotely.' },
      { question: 'Will I get a written scope before you start?', answer: 'Yes. We agree what is included, what is excluded and how changes are handled in writing before any work begins.' },
    ],
  },
  'civil-engineering': {
    quality: ['Investigate ground conditions before the design is fixed, not after excavation starts.', 'Set out and check levels and falls so water drains where it should.', 'Test materials, such as concrete and backfill, to the specification for the job.', 'Inspect excavations, reinforcement and compaction before they are covered.', 'Keep records of inspections and changes so the final account matches what was built.'],
    mistakes: ['Ignoring soil conditions, including expansive black cotton soil, when choosing foundations.', 'Treating drainage as an afterthought instead of designing it with the building.', 'Skipping retaining walls or erosion control on sloping plots until damage appears.', 'Using the same specification everywhere without checking what the ground and loads actually need.', 'Letting site works start before access, water and power for the contractors are sorted.'],
    proof: 'Our civil work includes site and infrastructure elements around buildings such as drainage, retaining structures, roads and external works, and renovation of industrial buildings such as the godown renovations for Kell Chemicals in Thika. See the <a href="/projects">projects</a> and read our guides on <a href="/blog">foundations, drainage and ground conditions</a>.',
    faqs: [
      { question: 'When do I need a civil engineer rather than only a contractor?', answer: 'Whenever the ground, slope, drainage or loads are not straightforward: sloping plots, poor soils, retaining walls, basements, roads, or any structure where failure would be unsafe.' },
      { question: 'Do you assess the ground before designing foundations?', answer: 'Yes. We recommend a site assessment and, where needed, investigation of the ground so the foundation design suits the real conditions.' },
      { question: 'Can civil works be done alongside the building?', answer: 'Yes. Coordinating them with the building programme avoids rework, for example cutting finished surfaces to install drainage.' },
    ],
  },
  'construction-management': {
    quality: ['Agree the programme, the budget and the reporting rhythm before work starts.', 'Check that every trade has the drawings and specifications they need when they arrive.', 'Inspect completed work against the scope before the next trade covers it.', 'Track variations and approvals in writing so cost and time effects are visible.', 'Hold regular site meetings and send written updates after each one.'],
    mistakes: ['Appointing trades separately with no one responsible for coordinating them.', 'Letting changes happen verbally and finding the cost only at the final account.', 'Ordering materials late and stopping work while they arrive.', 'Skipping inspections between trades and discovering defects after finishes are on.', 'Having no snag list or handover process at completion.'],
    proof: 'We manage projects of different sizes, from retail shop renovation at Hazina Trade Centre in Nairobi and a lifestyle shop fit-out concept to residential buildings in several counties. Read how a project runs on our <a href="/why-choose-us">why choose us</a> page, or see the <a href="/projects">projects</a>.',
    faqs: [
      { question: 'Is construction management different from hiring a contractor?', answer: 'A contractor builds the work. Construction management plans, coordinates and controls time, cost and quality across everyone involved. We can provide it alongside building or on its own.' },
      { question: 'How will I know what is happening on site?', answer: 'We agree a reporting routine with you, with written updates, photographs and a record of decisions and changes.' },
      { question: 'What is a snag list?', answer: 'A list of defects or incomplete items found at inspection near the end of the job, with an agreed date for each to be fixed before sign-off.' },
    ],
  },
  'interior-design': {
    quality: ['Measure the space and confirm services such as lighting points, sockets and plumbing before the design is finalised.', 'Share material samples and finish schedules for approval before ordering.', 'Check surfaces, joinery and fixings for alignment and finish as each trade completes.', 'Coordinate lighting, ceilings and wiring so finishes are not cut into afterwards.', 'Do a room-by-room inspection with you at handover and record any touch-ups.'],
    mistakes: ['Choosing finishes before deciding how each room will actually be used.', 'Overlooking lighting and ventilation, which affect comfort more than colour does.', 'Buying furniture before the layout and dimensions are fixed.', 'Using materials that are hard to keep clean in busy areas such as shops, kitchens and entrances.', 'Leaving storage until last, so the finished room feels cluttered.'],
    proof: 'Our interior work includes retail shop renovation at Hazina Trade Centre in Nairobi, a lifestyle shop fit-out concept, and residential interiors such as Maisha Heights in Thika. Some images in our portfolio are design visuals, and each project page says what stage it has reached. See the <a href="/projects">projects</a> or read our <a href="/blog">interior design guides</a>.',
    faqs: [
      { question: 'Do you do the design and the fit-out?', answer: 'Yes. We can design the space and carry out the work, so the design that is agreed is the design that is built.' },
      { question: 'Can you work around a shop that stays open?', answer: 'We plan around landlord rules, opening hours and deliveries, and can phase work to limit disruption. Tell us your constraints at the first meeting.' },
      { question: 'Are the images on your website real photos?', answer: 'Some are photographs and some are design visuals. The stage of each project is stated on its page.' },
    ],
  },
  'land-development': {
    quality: ['Check ownership, boundaries and access before any design or purchase decision.', 'Assess soil, slope, drainage and water availability on the actual plot.', 'Confirm zoning and approval requirements for the intended use.', 'Plan roads, drainage and utilities before individual buildings.', 'Phase the work so each stage is completed and paid for before the next begins.'],
    mistakes: ['Paying for land before a proper search and survey have been done.', 'Assuming water, power and road access will be easy to get later.', 'Designing buildings before understanding the plot, then redesigning around surprises.', 'Ignoring seasonal access on rural plots, which delays material deliveries.', 'Planning the whole site at once with no phasing, tying up money in unfinished work.'],
    proof: 'Our portfolio includes a proposed modern farm house in Trans Nzoia, Kitale, residential designs at Kijani Ridge in Tatu City, and plots developed in Kajiado and Kiambu counties. Read our guides on <a href="/blog">buying and preparing land</a> or see the <a href="/locations">areas we serve</a>.',
    faqs: [
      { question: 'Can you help before I buy a plot?', answer: 'Yes. We can visit the plot with you and advise on access, soil, drainage and what can realistically be built, though legal checks on title and ownership should be done by your lawyer.' },
      { question: 'Do you develop land for resale?', answer: 'We help owners and developers plan and build on their land. Tell us your goals and we will discuss the options and phasing.' },
      { question: 'Can you work on rural or farm plots?', answer: 'Yes. Rural plots need extra attention to access, water, power and supervision, and we plan for these from the start.' },
    ],
  },
  'renovations-alterations': {
    quality: ['Investigate the existing structure and services before deciding what can be changed.', 'Protect occupied areas, furniture and finishes during the work.', 'Isolate and make safe services such as water and electricity before opening up walls.', 'Match new work to existing levels and finishes so the join is not obvious.', 'Check for damp, cracks and leaks while surfaces are open, and deal with causes, not just symptoms.'],
    mistakes: ['Starting without checking what is behind the walls, ceilings and floors.', 'Covering damp or leaks with paint instead of fixing the source.', 'Removing walls without an engineer confirming what they carry.', 'Underestimating how long it takes to live through works, and not planning for it.', 'Spending on finishes before structure and services are sorted.'],
    proof: 'We have renovated retail premises such as Hazina Trade Centre in Nairobi and industrial buildings such as the Kell Chemicals godowns in Thika, as well as residential properties. Read our <a href="/blog">renovation and maintenance guides</a> or see the <a href="/projects">projects</a>.',
    faqs: [
      { question: 'Do I need approvals to alter my building?', answer: 'Structural changes, extensions and change of use usually need approval from the county. We help you understand what applies, and the owner and the professionals who sign the drawings remain responsible for the application.' },
      { question: 'Can I stay in the building during renovation?', answer: 'Often yes, with phasing and protection. It depends on the scope. We will tell you honestly if a part of the work needs the space to be empty.' },
      { question: 'Will renovation fix damp and leaks?', answer: 'It can, if the cause is found and treated. We assess the source first, and we can include waterproofing in the renovation scope.' },
    ],
  },
  waterproofing: {
    quality: ['Find the source of water entry before choosing a method, including cracks, joints and drainage.', 'Prepare the surface properly: clean, sound, dry where the system needs it, with cracks and defects repaired first.', 'Apply the system to the specification, with correct thickness, overlaps and details at upstands, pipes and corners.', 'Test the result where possible, for example by ponding water on a roof or testing a wet area before tiling.', 'Protect the finished waterproofing from damage by later trades, and record what was applied and where.'],
    mistakes: ['Painting over a leak, which hides the stain but does not stop the water.', 'Waterproofing the wrong side or the wrong place because the real source was not found.', 'Ignoring drainage, falls, gutters and downpipes that send water to the problem area.', 'Skipping detailing at joints, penetrations and upstands, which is where most failures start.', 'Choosing a product by name without checking it suits the surface, movement and exposure.'],
    proof: 'Our waterproofing work includes basement waterproofing at Muumbi House in Kasarani and roof and gutter waterproofing, and we plan waterproofing into new buildings and renovations. See the <a href="/projects">projects</a>, read the <a href="/blog">waterproofing guides</a>, or <a href="/book-a-visit">book a site visit</a> for an assessment.',
    faqs: [
      { question: 'How do I know if I need waterproofing or just a repair?', answer: 'A single failed joint can often be repaired. Widespread cracking, many old patches or water standing on the surface usually means the waterproofing layer needs renewing. A site assessment will tell you which.' },
      { question: 'Can you waterproof an existing building?', answer: 'Yes. Roofs, walls, basements and wet areas can be treated in existing buildings, although some methods work better when applied during construction.' },
    ],
  },
};
