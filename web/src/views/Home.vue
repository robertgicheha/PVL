<template>
  <div class="home">
    <!-- ═══════════════ HERO (slides: the home page record, then featured projects) ═══════════════ -->
    <!-- Same look as the About page hero: grey background, photo on the right fading into it, white text. -->
    <section class="st-hero relative isolate overflow-hidden" aria-roledescription="carousel" aria-label="Highlights"
      @mouseenter="heroPaused = true" @mouseleave="heroPaused = false" @focusin="heroPaused = true" @focusout="heroPaused = false">
      <template v-for="(slide, i) in heroSlides" :key="slide.id">
        <img v-if="i <= heroLoadedUpTo" :src="slide.bg_image" :srcset="imageSet(slide.bg_image)" sizes="100vw" :alt="slide.alt" :fetchpriority="i === 0 ? 'high' : 'low'" width="1280" height="720"
          class="absolute inset-y-0 right-0 -z-20 h-full w-full object-cover object-[70%_center] transition-opacity duration-700" :class="i === currentHeroSlide ? 'opacity-100' : 'opacity-0'" />
      </template>
      <div class="st-shade absolute inset-0 -z-10" aria-hidden="true"></div>

      <div class="mx-auto w-full max-w-6xl px-6 flex min-h-[30rem] flex-col justify-center pt-14 pb-20 lg:min-h-[36rem]">
        <Transition name="hero-fade" mode="out-in">
          <div :key="heroSlide.id" class="max-w-2xl">
            <p class="text-[11px] font-bold uppercase tracking-[0.14em] text-brand">{{ heroSlide.subtitle }}</p>
            <h1 class="mt-4 text-4xl font-semibold leading-[1.15] tracking-tight text-white sm:text-5xl lg:text-[3.4rem]">{{ heroSlide.title }}</h1>
            <p class="mt-5 max-w-lg text-base leading-relaxed text-blue-50 line-clamp-4 sm:text-lg">{{ heroSlide.description }}</p>
            <div class="mt-8 flex flex-wrap gap-3">
              <router-link :to="heroSlide.cta_link" class="st-btn gap-2">{{ heroSlide.cta_text }} <Icon name="arrow" class="size-4" /></router-link>
              <router-link :to="heroSlide.cta_link_2" class="st-btn-light min-h-[2.75rem] self-auto px-6 text-[0.85rem]">{{ heroSlide.cta_text_2 }}</router-link>
            </div>
          </div>
        </Transition>
      </div>
      <div v-if="heroSlides.length > 1" class="hero-dots absolute bottom-5 left-0 right-0 z-10 flex justify-center" role="group" aria-label="Choose slide">
        <button v-for="(slide, i) in heroSlides" :key="slide.id" type="button" class="dot" :class="{ 'is-active': i === currentHeroSlide }" :aria-label="`Show slide ${i + 1}: ${slide.title}`" :aria-current="i === currentHeroSlide" @click="goToHeroSlide(i)"></button>
      </div>
    </section>

       <!-- ═══════════════ WHAT WE DO (SERVICES) ═══════════════ -->
    <section v-if="sec.services" class="st-navy py-14 md:py-16">
      <div class="mx-auto w-full max-w-6xl px-6">
        <div class="flex flex-wrap items-end justify-between gap-4">
          <div class="max-w-xl">
            <p class="text-[#cfe9fb] text-[11px] font-bold tracking-[0.12em] uppercase">{{ sec.services.eyebrow }}</p>
            <h2 class="mt-2 text-2xl sm:text-[1.75rem] font-bold leading-tight tracking-tight text-white">{{ sec.services.title }}</h2>
            <p v-if="sec.services.text" class="mt-3 text-sm leading-relaxed text-white/85">{{ sec.services.text }}</p>
          </div>
          <router-link :to="sec.services.button_url || '/services'" class="inline-flex items-center gap-2 text-xs font-bold text-[#cfe9fb] hover:underline underline-offset-4 shrink-0">{{ sec.services.button_label || 'All services' }} <Icon name="arrow" class="size-4" /></router-link>
        </div>
        <div class="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <router-link v-for="service in site.services.slice(0, sec.services.count || 5)" :key="service.slug" :to="`/services/${service.slug}`" class="st-card rounded-md !bg-white !text-blue-800 transition hover:border-white/40 hover:shadow-md flex flex-col p-5">
            <Icon :name="serviceIcons[service.slug] || 'building'" class="size-11 !text-blue-700" />
            <h3 class="mt-5 text-[13px] font-bold leading-snug !text-ink">{{ service.title }}</h3>
            <p class="mt-2 grow text-xs leading-relaxed !text-ink-soft line-clamp-4">{{ service.excerpt }}</p>
            <span class="inline-flex items-center gap-2 text-xs font-bold !text-blue-700 hover:underline underline-offset-4 mt-4">Learn More <Icon name="arrow" class="size-4" /></span>
          </router-link>
        </div>
      </div>
    </section>

    <!-- ═══════════════ FIGURES STRIP ═══════════════ -->
    <section v-if="figures.length" ref="counterBar" class="border-y border-border bg-muted/50 py-9" aria-label="Pawil Ventures in numbers">
      <ul class="mx-auto w-full max-w-6xl px-6 grid grid-cols-2 gap-y-7 lg:grid-flow-col lg:auto-cols-fr lg:divide-x lg:divide-border">
        <li v-for="figure in figures" :key="figure.title" class="flex flex-col items-center gap-2 px-3 text-center sm:flex-row sm:justify-center sm:gap-4 sm:text-left">
          <Icon :name="figure.icon || 'building'" class="size-10 shrink-0 text-primary" />
          <p>
            <span class="block text-2xl font-bold leading-none text-foreground tabular-nums">{{ counterText(figure) }}</span>
            <span class="mt-1.5 block text-xs text-muted-foreground">{{ figure.title }}</span>
          </p>
        </li>
      </ul>
    </section>

    <RenderLater :step="1">
      <!-- ═══════════════ FEATURED PROJECTS ═══════════════ -->
      <section v-if="sec.projects && home.projects.length" class="bg-background py-14 md:py-16">
        <div class="mx-auto w-full max-w-6xl px-6">
          <div class="flex flex-wrap items-end justify-between gap-4">
            <div class="max-w-xl">
              <p class="text-primary text-[11px] font-bold tracking-[0.12em] uppercase">{{ sec.projects.eyebrow }}</p>
              <h2 class="mt-2 text-2xl sm:text-[1.75rem] font-bold leading-tight tracking-tight text-foreground">{{ sec.projects.title }}</h2>
              <p v-if="sec.projects.text" class="mt-3 text-sm leading-relaxed text-muted-foreground">{{ sec.projects.text }}</p>
            </div>
            <router-link :to="sec.projects.button_url || '/projects'" class="inline-flex items-center gap-2 text-xs font-bold text-primary hover:underline underline-offset-4 shrink-0">{{ sec.projects.button_label || 'View All Projects' }} <Icon name="arrow" class="size-4" /></router-link>
          </div>
          <Swiper class="mt-8" :modules="[Autoplay]" :slides-per-view="1" :space-between="16" :speed="600" :rewind="true" :autoplay="autoplay(5000, home.projects.length > 4)"
            :breakpoints="{ 640: { slidesPerView: 2 }, 1024: { slidesPerView: 4 } }" @swiper="syncProjects" @slide-change="syncProjects" @breakpoint="syncProjects">
            <SwiperSlide v-for="project in home.projects" :key="project.slug" class="!h-auto">
              <router-link :to="`/${project.slug}`" class="rounded-md border border-border bg-card transition hover:border-primary/50 hover:shadow-md group flex h-full flex-col overflow-hidden">
                <div class="aspect-[16/10] overflow-hidden bg-muted">
                  <img :src="project.image" :srcset="imageSet(project.image)" sizes="(min-width: 1024px) 270px, (min-width: 640px) 50vw, 100vw" :alt="project.image_alt || project.title" width="640" height="400" loading="lazy" decoding="async" class="size-full object-cover transition-transform duration-500 group-hover:scale-105" />
                </div>
                <div class="p-3.5">
                  <h3 class="text-[13px] font-bold leading-snug text-foreground line-clamp-2">{{ project.title }}</h3>
                  <p class="mt-1.5 text-[11px] text-muted-foreground">{{ project.category }}</p>
                  <p class="mt-1 text-[11px] text-muted-foreground">{{ project.county }}<template v-if="project.project_status === 'proposed'"> · Proposed design</template><template v-else-if="project.project_status === 'ongoing'"> · Ongoing</template></p>
                </div>
              </router-link>
            </SwiperSlide>
          </Swiper>
          <div v-if="projectsNav.count > 1" class="mt-5 flex justify-center" role="group" aria-label="Choose projects">
            <button v-for="n in projectsNav.count" :key="n" type="button" class="dot" :class="{ 'is-active': projectsNav.index === n - 1 }" :aria-label="`Show projects ${n}`" @click="projectsSwiper?.slideTo(n - 1)"></button>
          </div>
        </div>
      </section>
    </RenderLater>

    <RenderLater :step="2">
      <!-- ═══════════════ OUR PROCESS ═══════════════ -->
      <section v-if="sec.process && steps.length" class="border-y border-border bg-muted/50 py-14 md:py-16">
        <div class="mx-auto w-full max-w-6xl px-6 grid gap-10 lg:grid-cols-[17rem_minmax(0,1fr)]">
          <div>
            <p class="text-primary text-[11px] font-bold tracking-[0.12em] uppercase">{{ sec.process.eyebrow }}</p>
            <h2 class="mt-2 text-2xl sm:text-[1.75rem] font-bold leading-tight tracking-tight text-foreground">{{ sec.process.title }}</h2>
            <p class="mt-3 text-sm leading-relaxed text-muted-foreground">{{ sec.process.text }}</p>
            <router-link :to="sec.process.button_url || '/why-choose-us'" class="inline-flex items-center justify-center gap-2 rounded-md bg-primary px-6 py-3 text-sm font-semibold text-white transition hover:bg-primary-hover mt-5 !px-4 !py-2.5 !text-xs">{{ sec.process.button_label || 'Learn More About Our Process' }}</router-link>
          </div>
          <ol class="grid content-center gap-8 sm:grid-cols-2 lg:grid-flow-col lg:auto-cols-fr lg:grid-cols-none lg:gap-0">
            <li v-for="(step, idx) in steps" :key="step.title" class="relative px-2 text-center">
              <span v-if="idx < steps.length - 1" class="absolute top-[1.1rem] left-1/2 hidden h-px w-full bg-primary/50 lg:block" aria-hidden="true"></span>
              <span class="relative mx-auto grid size-9 place-items-center rounded-full bg-primary text-sm font-bold text-white">{{ idx + 1 }}</span>
              <h3 class="mt-5 text-[13px] font-bold text-foreground">{{ step.title }}</h3>
              <p class="mx-auto mt-2 max-w-44 text-xs leading-relaxed text-muted-foreground">{{ step.text }}</p>
            </li>
          </ol>
        </div>
      </section>
    </RenderLater>

    <RenderLater :step="3">
      <!-- ═══════════════ TESTIMONIALS ═══════════════ -->
      <section v-if="sec.testimonials && home.testimonials.length" class="st-navy py-14 md:py-16">
        <div class="mx-auto w-full max-w-6xl px-6 grid gap-8 lg:grid-cols-[15rem_minmax(0,1fr)] lg:items-center">
          <div>
            <p class="text-[#cfe9fb] text-[11px] font-bold tracking-[0.12em] uppercase">{{ sec.testimonials.eyebrow }}</p>
            <h2 class="mt-2 text-2xl sm:text-[1.75rem] font-bold leading-tight tracking-tight text-white">{{ sec.testimonials.title }}</h2>
            <router-link :to="sec.testimonials.button_url || '/testimonials'" class="inline-flex items-center gap-2 text-xs font-bold text-[#cfe9fb] hover:underline underline-offset-4 mt-4">{{ sec.testimonials.button_label || 'More reviews' }} <Icon name="arrow" class="size-4" /></router-link>
            <a v-if="site.googleReviewUrl" :href="site.googleReviewUrl" target="_blank" rel="noopener" class="inline-flex items-center gap-2 text-xs font-bold text-[#cfe9fb] hover:underline underline-offset-4 mt-2 block">Leave a Google review</a>
          </div>
          <div class="min-w-0">
            <Swiper :modules="[Autoplay]" :slides-per-view="1" :space-between="16" :speed="600" :rewind="true" :autoplay="autoplay(6000, home.testimonials.length > 1)"
              :breakpoints="{ 640: { slidesPerView: 2 }, 1024: { slidesPerView: 3 } }" @swiper="syncTestimonials" @slide-change="syncTestimonials" @breakpoint="syncTestimonials">
              <SwiperSlide v-for="review in home.testimonials" :key="review.name" class="!h-auto">
                <figure class="st-card rounded-md transition hover:border-white/40 hover:shadow-md flex h-full flex-col p-5">
                  <Icon name="quote" class="size-6 text-[#cfe9fb]" />
                  <blockquote class="mt-3 grow text-xs leading-relaxed text-white/90 line-clamp-6">{{ review.quote }}</blockquote>
                  <figcaption class="mt-5 flex items-center gap-3">
                    <span class="grid size-9 shrink-0 place-items-center rounded-full bg-white/15 text-xs font-bold text-white" aria-hidden="true">{{ review.name.charAt(0).toUpperCase() }}</span>
                    <span class="min-w-0">
                      <span class="block truncate text-xs font-bold text-white">{{ review.name }}</span>
                      <a v-if="review.source_url" :href="review.source_url" target="_blank" rel="noopener" class="block truncate text-[11px] text-white/95 underline">{{ review.source || 'Source' }}</a>
                      <span v-else class="block truncate text-[11px] text-white/95">{{ review.source || 'Client' }}</span>
                    </span>
                  </figcaption>
                </figure>
              </SwiperSlide>
            </Swiper>
            <div v-if="testimonialsNav.count > 1" class="mt-5 flex justify-center" role="group" aria-label="Choose testimonials">
            <button v-for="n in testimonialsNav.count" :key="n" type="button" class="dot" :class="{ 'is-active': testimonialsNav.index === n - 1 }" :aria-label="`Show testimonials ${n}`" @click="testimonialsSwiper?.slideTo(n - 1)"></button>
          </div>
          </div>
        </div>
      </section>
    </RenderLater>

    <RenderLater :step="4">
      <!-- ═══════════════ ABOUT US, VISION, MISSION AND VALUES ═══════════════ -->
      <section v-if="sec.aboutpanel" class="border-t border-border bg-muted/50 py-14 md:py-16">
        <div class="mx-auto w-full max-w-6xl px-6">
          <div class="grid items-center gap-10 lg:grid-cols-2">
            <img :src="photo(5).image" :srcset="imageSet(photo(5).image)" sizes="(min-width: 1024px) 560px, 100vw" :alt="photo(5).alt" width="640" height="440" loading="lazy" class="aspect-[16/11] w-full rounded-md object-cover" />
            <div>
              <p class="text-primary text-[11px] font-bold tracking-[0.12em] uppercase">{{ sec.aboutpanel.eyebrow }}</p>
              <h2 class="mt-2 text-2xl sm:text-[1.75rem] font-bold leading-tight tracking-tight text-foreground">{{ sec.aboutpanel.title }}</h2>
              <div class="prose-pv text-sm" v-html="page.body"></div>
              <router-link :to="sec.aboutpanel.button_url || '/about'" class="inline-flex items-center justify-center gap-2 rounded-md bg-primary px-6 py-3 text-sm font-semibold text-white transition hover:bg-primary-hover mt-3">{{ sec.aboutpanel.button_label || 'Learn more about us' }} <Icon name="arrow" class="size-4" /></router-link>
            </div>
          </div>
          <ul v-if="values.length" class="mt-10 grid gap-4 md:grid-cols-3">
            <li v-for="value in values" :key="value.title" class="rounded-md border border-border bg-card transition hover:border-primary/50 hover:shadow-md p-5">
              <Icon :name="value.icon || 'check'" class="size-8 text-primary" />
              <h3 class="mt-3 text-[13px] font-bold text-foreground">{{ value.title }}</h3>
              <p class="mt-2 text-xs leading-relaxed text-muted-foreground">{{ value.text }}</p>
            </li>
          </ul>
        </div>
      </section>
    </RenderLater>

    <RenderLater :step="5">
      <!-- ═══════════════ OUR EXPERTISE ═══════════════ -->
      <section v-if="sec.expertise && expertise.length" class="border-t border-border bg-background py-14 md:py-16">
        <div class="mx-auto w-full max-w-6xl px-6">
          <p class="text-primary text-[11px] font-bold tracking-[0.12em] uppercase text-center">{{ sec.expertise.title }}</p>
          <ul class="mt-9 grid gap-y-9 sm:grid-cols-2 lg:grid-flow-col lg:auto-cols-fr lg:divide-x lg:divide-border">
            <li v-for="item in expertise" :key="item.title" class="px-5 text-center">
              <Icon :name="item.icon || 'building'" class="mx-auto size-10 text-primary" />
              <h3 class="mt-4 text-[13px] font-bold text-foreground">{{ item.title }}</h3>
              <p class="mx-auto mt-2 max-w-48 text-xs leading-relaxed text-muted-foreground">{{ item.text }}</p>
            </li>
          </ul>
        </div>
      </section>
    </RenderLater>

    <RenderLater :step="6">
      <!-- ═══════════════ OUR PARTNERS (infinite carousel of past clients) ═══════════════ -->
      <!-- Logos are managed in Dashboard > CMS > Content blocks > Client logos. The carousel pauses while pointed at. -->
      <section v-if="sec.clients && clientRow.length" class="border-t border-border bg-muted/50 py-14 md:py-16" aria-labelledby="partners-title">
        <div class="mx-auto w-full max-w-6xl px-6 text-center">
          <p class="text-primary text-[11px] font-bold tracking-[0.12em] uppercase">{{ sec.clients.eyebrow }}</p>
          <h2 id="partners-title" class="mt-2 text-2xl sm:text-[1.75rem] font-bold leading-tight tracking-tight text-foreground">{{ sec.clients.title }}</h2>
        </div>
        <div class="marquee mx-auto mt-9 max-w-6xl" :style="{ '--marquee-time': `${Math.max(20, clientRow.length * 3)}s` }">
          <ul class="marquee-track items-center gap-4 pr-4">
            <!-- The logos twice over, so the loop has no gap. The second copy is hidden from screen readers. -->
            <li v-for="(client, i) in [...clientRow, ...clientRow]" :key="i" :aria-hidden="i >= clientRow.length" class="logo-tile grid h-24 w-44 shrink-0 place-items-center rounded-md border border-border px-5">
              <component :is="client.url && i < clientRow.length ? 'a' : 'span'" :href="client.url || undefined" target="_blank" rel="noopener" class="grid size-full place-items-center">
                <img v-if="client.image" :src="client.image" :alt="client.name" loading="lazy" decoding="async" width="136" height="64" class="h-16 w-full object-contain" />
                <span v-else class="text-sm font-bold text-navy-950">{{ client.name }}</span>
              </component>
            </li>
          </ul>
        </div>
      </section>
    </RenderLater>

    <RenderLater :step="7">
      <!-- ═══════════════ BANNER (separates sections) ═══════════════ -->
      <section v-if="banners[0]" class="relative isolate overflow-hidden text-white" :aria-label="banners[0].title">
        <img :src="bannerImage(banners[0], 3)" :srcset="imageSet(bannerImage(banners[0], 3))" sizes="100vw" alt="" loading="lazy" width="1280" height="720" class="absolute inset-0 -z-20 h-full w-full object-cover" />
        <div class="theme-overlay absolute inset-0 -z-10" aria-hidden="true"></div>
        <div class="mx-auto w-full max-w-6xl px-6 py-12 md:py-14">
          <div class="max-w-md">
            <p class="text-[11px] font-bold tracking-[0.12em] uppercase text-[#cfe9fb]">{{ banners[0].eyebrow }}</p>
            <h2 class="mt-2 text-2xl sm:text-[1.75rem] font-bold leading-tight tracking-tight text-white">{{ banners[0].title }}</h2>
            <p class="mt-3 text-sm leading-relaxed text-white">{{ banners[0].text }}</p>
            <router-link v-if="banners[0].button_label" :to="banners[0].button_url || '/contact'" class="inline-flex items-center justify-center gap-2 rounded-md bg-white px-6 py-3 text-sm font-semibold text-[#0a4670] transition hover:bg-[#d3eafb] mt-6">{{ banners[0].button_label }} <Icon name="arrow" class="size-4" /></router-link>
          </div>
        </div>
      </section>
    </RenderLater>

    <RenderLater :step="8">
      <!-- ═══════════════ INDUSTRIES WE SERVE ═══════════════ -->
      <section v-if="home.industries.length" class="bg-muted/60 py-6 md:py-8">
        <div class="mx-auto w-full max-w-7xl px-3 sm:px-6">
          <div class="rounded-2xl border border-border bg-card py-10 md:py-14">
            <div class="mx-auto w-full max-w-6xl px-5 sm:px-8 lg:px-12">
              <div class="grid items-end gap-5 md:grid-cols-[1fr_minmax(0,26rem)]">
                <div>
                  <p class="flex items-center gap-2 text-xs font-semibold text-primary"><span class="grid size-4 place-items-center rounded-sm bg-primary text-white"><Icon name="chart" class="size-3" /></span>Industries</p>
                  <h2 class="mt-2 text-2xl leading-snug tracking-tight text-primary sm:text-[1.75rem]"><span class="block font-bold">Industries</span> <span class="block font-normal">We Serve</span></h2>
                </div>
                <div>
                  <p class="text-sm leading-relaxed text-foreground">From family homes to shops, industrial buildings and land, Pawil Ventures plans each job around the way the property is actually used.</p>
                  <router-link to="/industries" class="mt-3 inline-flex items-center gap-2 text-xs font-bold text-primary underline-offset-4 hover:underline">All industries <Icon name="arrow" class="size-4" /></router-link>
                </div>
              </div>
              <Swiper class="mt-8" :modules="[Autoplay]" :slides-per-view="1" :space-between="19" :speed="600" :rewind="true" :autoplay="autoplay(4500)"
                :breakpoints="{ 640: { slidesPerView: 2 }, 1024: { slidesPerView: 4 } }" @swiper="syncIndustries" @slide-change="syncIndustries" @breakpoint="syncIndustries">
                <SwiperSlide v-for="industry in home.industries" :key="industry.slug" class="!h-auto">
                  <router-link :to="`/industries/${industry.slug}`" class="group relative isolate block aspect-[7/10] overflow-hidden rounded-xl bg-[#0a4670]">
                    <img v-if="industry.image" :src="industry.image" :srcset="imageSet(industry.image)" sizes="(min-width: 1024px) 640px, 100vw" alt="" width="640" height="400" loading="lazy" class="absolute inset-0 -z-20 size-full object-cover grayscale transition duration-500 group-hover:scale-105 group-hover:grayscale-0" />
                    <h3 class="px-4 pt-8 text-center text-base leading-snug font-semibold text-balance text-white [text-shadow:0_2px_8px_rgb(0_0_0/0.6)] sm:text-lg">{{ industry.title }}</h3>
                    <span class="absolute inset-x-0 bottom-5 flex justify-center opacity-0 transition group-hover:opacity-100 group-focus-visible:opacity-100" aria-hidden="true"><span class="inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-xs font-bold text-[#0a4670]">Learn More <Icon name="arrow" class="size-4" /></span></span>
                  </router-link>
                </SwiperSlide>
              </Swiper>
              <div v-if="industriesNav.count > 1" class="mt-8 flex items-center justify-center gap-5" role="group" aria-label="Choose industries">
                <button type="button" class="grid size-9 cursor-pointer place-items-center rounded-full bg-primary text-white transition hover:bg-primary-hover disabled:cursor-default disabled:opacity-35" aria-label="Previous industries" :disabled="industriesNav.index === 0" @click="industriesSwiper?.slidePrev()"><Icon name="arrow" class="size-4 rotate-180" /></button>
                <span class="flex items-center">
                  <button v-for="n in industriesNav.count" :key="n" type="button" class="dot" :class="{ 'is-active': industriesNav.index === n - 1 }" :aria-label="`Show industries ${n}`" @click="industriesSwiper?.slideTo(n - 1)"></button>
                </span>
                <button type="button" class="grid size-9 cursor-pointer place-items-center rounded-full bg-primary text-white transition hover:bg-primary-hover disabled:cursor-default disabled:opacity-35" aria-label="Next industries" :disabled="industriesNav.index >= industriesNav.count - 1" @click="industriesSwiper?.slideNext()"><Icon name="arrow" class="size-4" /></button>
              </div>
            </div>
          </div>
        </div>
      </section>
    </RenderLater>

    <RenderLater :step="9">
      <!-- ═══════════════ WHY CHOOSE US ═══════════════ -->
      <section v-if="whyReasons.length" class="border-y border-border bg-muted/50 py-14 md:py-16">
        <div class="mx-auto w-full max-w-6xl px-6 grid gap-8 lg:grid-cols-[15rem_minmax(0,1fr)]">
          <div>
            <p class="text-primary text-[11px] font-bold tracking-[0.12em] uppercase">Why choose us</p>
            <h2 class="mt-2 text-2xl sm:text-[1.75rem] font-bold leading-tight tracking-tight text-foreground">Why Pawil Ventures</h2>
            <p class="mt-3 text-sm leading-relaxed text-muted-foreground">From the first site visit to handover and beyond, we keep your project clear, careful and accountable.</p>
            <router-link to="/why-choose-us" class="inline-flex items-center gap-2 text-xs font-bold text-primary hover:underline underline-offset-4 mt-4">Read more<span class="sr-only"> about why clients choose Pawil Ventures</span> <Icon name="arrow" class="size-4" /></router-link>
          </div>
          <ul class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <li v-for="reason in whyReasons.slice(0, 6)" :key="reason.title" class="rounded-md border border-border bg-card transition hover:border-primary/50 hover:shadow-md p-5">
              <Icon :name="reason.icon || 'check'" class="size-8 text-primary" />
              <h3 class="mt-3 text-[13px] font-bold text-foreground">{{ reason.title }}</h3>
              <p class="mt-2 text-xs leading-relaxed text-muted-foreground">{{ reason.text }}</p>
            </li>
          </ul>
        </div>
      </section>
    </RenderLater>

    <RenderLater :step="10">
      <!-- ═══════════════ COST ESTIMATOR ═══════════════ -->
      <!-- <section v-if="sec.estimator" v-show="estimatorTool?.available" class="bg-background py-14 md:py-16">
        <div class="mx-auto w-full max-w-6xl px-6 grid items-start gap-10 lg:grid-cols-[1fr_1.1fr]">
          <div>
            <p class="text-primary text-[11px] font-bold tracking-[0.12em] uppercase">{{ sec.estimator.eyebrow }}</p>
            <h2 class="mt-2 text-2xl sm:text-[1.75rem] font-bold leading-tight tracking-tight text-foreground">{{ sec.estimator.title }}</h2>
            <p class="mt-3 text-sm leading-relaxed text-muted-foreground">{{ sec.estimator.text }}</p>
            <ul class="mt-5 space-y-2.5 text-xs text-foreground">
              <li class="flex gap-3"><Icon name="check" class="size-4 shrink-0 text-primary" /> Pick a building type and finish level</li>
              <li class="flex gap-3"><Icon name="check" class="size-4 shrink-0 text-primary" /> Slide the floor area and watch the range change</li>
              <li class="flex gap-3"><Icon name="check" class="size-4 shrink-0 text-primary" /> We confirm it after a site visit</li>
            </ul>
          </div>
          <CostEstimator ref="estimatorTool" />
        </div>
      </section> -->
    </RenderLater>

    <RenderLater :step="11">
      <!-- ═══════════════ PROJECTS IN THE FIELD (banner style) ═══════════════ -->
      <section v-if="sec.field" class="relative isolate overflow-hidden text-white" :aria-label="sec.field.title">
        <img :src="photo(4).image" :srcset="imageSet(photo(4).image)" sizes="100vw" alt="" loading="lazy" width="1280" height="720" class="absolute inset-0 -z-20 h-full w-full object-cover" />
        <div class="theme-overlay absolute inset-0 -z-10" aria-hidden="true"></div>
        <div class="mx-auto w-full max-w-6xl px-6 py-12 md:py-14">
          <div class="max-w-md">
            <p class="text-[11px] font-bold tracking-[0.12em] uppercase text-[#cfe9fb]">{{ sec.field.eyebrow }}</p>
            <h2 class="mt-2 text-2xl sm:text-[1.75rem] font-bold leading-tight tracking-tight text-white">{{ sec.field.title }}</h2>
            <p class="mt-3 text-sm leading-relaxed text-white">{{ sec.field.text }}</p>
            <div class="mt-6 flex flex-wrap gap-3">
              <router-link :to="sec.field.button_url || '/projects'" class="inline-flex items-center justify-center gap-2 rounded-md bg-white px-6 py-3 text-sm font-semibold text-[#0a4670] transition hover:bg-[#d3eafb]">{{ sec.field.button_label || 'See our projects' }} <Icon name="arrow" class="size-4" /></router-link>
              <router-link to="/about" class="inline-flex items-center justify-center gap-2 rounded-md border border-white/60 px-6 py-3 text-sm font-semibold text-white transition hover:bg-white/10">About us</router-link>
            </div>
          </div>
        </div>
      </section>
    </RenderLater>

    <RenderLater :step="12">
      <!-- ═══════════════ WHERE WE WORK (MAP) ═══════════════ -->
      <section v-if="sec.map" class="bg-background py-14 md:py-16">
        <div class="mx-auto w-full max-w-6xl px-6 grid items-center gap-10 lg:grid-cols-2">
          <div class="mx-auto w-full max-w-sm">
            <KenyaMap :places="home.places" :projects="portfolio.items" />
            <p class="mt-2 text-center text-[11px] text-muted-foreground">Point at a dot to preview a project. Select it for the details.</p>
          </div>
          <div>
            <p class="text-primary text-[11px] font-bold tracking-[0.12em] uppercase">{{ sec.map.eyebrow }}</p>
            <h2 class="mt-2 text-2xl sm:text-[1.75rem] font-bold leading-tight tracking-tight text-foreground">{{ sec.map.title }}</h2>
            <p class="mt-3 text-sm leading-relaxed text-muted-foreground">{{ sec.map.text }}</p>
            <ul v-if="home.places.length" class="mt-5 flex flex-wrap gap-2 text-xs" aria-label="Counties">
              <li v-for="place in home.places" :key="place.name">
                <router-link :to="{ path: '/projects', query: { county: place.name } }" class="inline-flex items-center gap-1.5 rounded-md border border-border bg-card px-3 py-2 font-semibold text-foreground hover:border-primary">{{ place.name }} <span class="text-muted-foreground">{{ place.total }}</span></router-link>
              </li>
            </ul>
            <router-link :to="sec.map.button_url || '/locations'" class="inline-flex items-center justify-center gap-2 rounded-md bg-primary px-6 py-3 text-sm font-semibold text-white transition hover:bg-primary-hover mt-6">{{ sec.map.button_label || 'Our locations' }} <Icon name="arrow" class="size-4" /></router-link>
          </div>
        </div>
      </section>
    </RenderLater>

    <RenderLater :step="13">
      <!-- ═══════════════ EXTRA BANNERS (second banner onwards) ═══════════════ -->
      <section v-for="banner in banners.slice(1)" :key="banner.id" class="relative isolate overflow-hidden text-white" :aria-label="banner.title">
        <img :src="bannerImage(banner, 6)" :srcset="imageSet(bannerImage(banner, 6))" sizes="100vw" alt="" loading="lazy" width="1280" height="720" class="absolute inset-0 -z-20 h-full w-full object-cover" />
        <div class="theme-overlay absolute inset-0 -z-10" aria-hidden="true"></div>
        <div class="mx-auto w-full max-w-6xl px-6 py-12 md:py-14">
          <div class="max-w-md">
            <p class="text-[11px] font-bold tracking-[0.12em] uppercase text-[#cfe9fb]">{{ banner.eyebrow }}</p>
            <h2 class="mt-2 text-2xl sm:text-[1.75rem] font-bold leading-tight tracking-tight text-white">{{ banner.title }}</h2>
            <p class="mt-3 text-sm leading-relaxed text-white">{{ banner.text }}</p>
            <router-link v-if="banner.button_label" :to="banner.button_url || '/contact'" class="inline-flex items-center justify-center gap-2 rounded-md bg-white px-6 py-3 text-sm font-semibold text-[#0a4670] transition hover:bg-[#d3eafb] mt-6">{{ banner.button_label }} <Icon name="arrow" class="size-4" /></router-link>
          </div>
        </div>
      </section>
    </RenderLater>

    <RenderLater :step="14">
      <!-- ═══════════════ QUICK LINKS ═══════════════ -->
      <section class="bg-background py-14 md:py-16">
        <div class="mx-auto w-full max-w-6xl px-6">
          <p class="text-primary text-[11px] font-bold tracking-[0.12em] uppercase">Quick Links</p>
          <h2 class="mt-2 text-2xl sm:text-[1.75rem] font-bold leading-tight tracking-tight text-foreground">Everything we offer</h2>
          <div class="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <router-link v-for="link in quickLinks" :key="link.to" :to="link.to" class="rounded-md border border-border bg-card transition hover:border-primary/50 hover:shadow-md flex items-center gap-4 p-5">
              <Icon :name="link.icon" class="size-9 shrink-0 text-primary" />
              <span><span class="block text-[13px] font-bold text-foreground">{{ link.title }}</span><span class="mt-1 block text-xs text-muted-foreground">{{ link.text }}</span></span>
            </router-link>
          </div>
        </div>
      </section>
    </RenderLater>

    <RenderLater :step="15">
      <!-- ═══════════════ BLOG ═══════════════ -->
      <section v-if="sec.blog && home.posts.length" class="border-t border-border bg-muted/50 py-14 md:py-16">
        <div class="mx-auto w-full max-w-6xl px-6">
          <div class="flex flex-wrap items-end justify-between gap-4">
            <div class="max-w-xl">
              <p class="text-primary text-[11px] font-bold tracking-[0.12em] uppercase">{{ sec.blog.eyebrow }}</p>
              <h2 class="mt-2 text-2xl sm:text-[1.75rem] font-bold leading-tight tracking-tight text-foreground">{{ sec.blog.title }}</h2>
              <p v-if="sec.blog.text" class="mt-3 text-sm leading-relaxed text-muted-foreground">{{ sec.blog.text }}</p>
            </div>
            <router-link :to="sec.blog.button_url || '/blog'" class="inline-flex items-center gap-2 text-xs font-bold text-primary hover:underline underline-offset-4 shrink-0">{{ sec.blog.button_label || 'View all articles' }} <Icon name="arrow" class="size-4" /></router-link>
          </div>
          <div class="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <router-link v-for="post in home.posts" :key="post.slug" :to="`/blog/${post.slug}`" class="rounded-md border border-border bg-card transition hover:border-primary/50 hover:shadow-md flex flex-col overflow-hidden">
              <div class="aspect-[16/10] overflow-hidden bg-muted"><img v-if="post.image" :src="post.image" :srcset="imageSet(post.image)" sizes="(min-width: 1024px) 360px, 100vw" :alt="post.image_alt || post.title" width="640" height="400" loading="lazy" class="size-full object-cover" /></div>
              <div class="p-4">
                <p class="text-[11px] text-muted-foreground">{{ post.category }} · {{ formatDate(post.publish_at) }}</p>
                <h3 class="mt-2 text-[13px] font-bold leading-snug text-foreground line-clamp-2">{{ post.title }}</h3>
                <p class="mt-2 text-xs leading-relaxed text-muted-foreground line-clamp-2">{{ post.excerpt }}</p>
              </div>
            </router-link>
          </div>
        </div>
      </section>
    </RenderLater>

    <RenderLater :step="16">
      <!-- ═══════════════ FAQ ═══════════════ -->
      <section v-if="sec.faq && home.faqs.length" class="bg-background py-14 md:py-16">
        <div class="mx-auto w-full max-w-6xl px-6 grid gap-8 lg:grid-cols-[15rem_minmax(0,1fr)]">
          <div>
            <p class="text-primary text-[11px] font-bold tracking-[0.12em] uppercase">{{ sec.faq.eyebrow }}</p>
            <h2 class="mt-2 text-2xl sm:text-[1.75rem] font-bold leading-tight tracking-tight text-foreground">{{ sec.faq.title }}</h2>
          </div>
          <div class="divide-y divide-border border-y border-border">
            <div v-for="(faq, idx) in home.faqs.slice(0, sec.faq.count || 6)" :key="faq.question">
              <button type="button" class="flex w-full items-center justify-between gap-6 py-4 text-left text-sm font-semibold text-foreground" :aria-expanded="openFaq === idx" @click="openFaq = openFaq === idx ? -1 : idx">
                {{ faq.question }}<Icon name="chevron" class="size-5 shrink-0 text-muted-foreground transition-transform" :class="openFaq === idx && 'rotate-180'" />
              </button>
              <p v-show="openFaq === idx" class="pb-4 text-xs leading-relaxed text-muted-foreground">{{ faq.answer }}</p>
            </div>
          </div>
        </div>
      </section>
    </RenderLater>

    <RenderLater :step="17">
      <!-- ═══════════════ CALL TO ACTION ═══════════════ -->
      <section v-if="sec.cta" class="border-t border-border bg-muted/50 py-10">
        <div class="mx-auto w-full max-w-6xl px-6 flex flex-wrap items-center justify-between gap-5">
          <div>
            <h2 class="text-xl font-bold text-foreground">{{ sec.cta.title }}</h2>
            <p class="mt-1.5 text-sm text-muted-foreground">{{ sec.cta.text }}</p>
          </div>
          <div class="flex flex-wrap gap-3">
            <router-link :to="sec.cta.button_url || '/get-a-quote'" class="inline-flex items-center justify-center gap-2 rounded-md bg-primary px-6 py-3 text-sm font-semibold text-white transition hover:bg-primary-hover">{{ sec.cta.button_label || 'Request a quote' }} <Icon name="arrow" class="size-4" /></router-link>
            <router-link to="/projects" class="inline-flex items-center justify-center gap-2 rounded-md border border-primary bg-card px-6 py-3 text-sm font-semibold text-primary transition hover:bg-primary hover:text-white">View our work</router-link>
          </div>
        </div>
      </section>
    </RenderLater>

    <RenderLater :step="18">
      <!-- ═══════════════ GET IN TOUCH ═══════════════ -->
      <section v-if="sec.contact" class="border-t border-border bg-background py-14 md:py-16">
        <div class="mx-auto w-full max-w-6xl px-6 grid items-start gap-10 lg:grid-cols-[0.8fr_1.2fr]">
          <div>
            <p class="text-primary text-[11px] font-bold tracking-[0.12em] uppercase">{{ sec.contact.eyebrow }}</p>
            <h2 class="mt-2 text-2xl sm:text-[1.75rem] font-bold leading-tight tracking-tight text-foreground">{{ sec.contact.title }}</h2>
            <p class="mt-3 text-sm leading-relaxed text-muted-foreground">{{ sec.contact.text }} <a :href="`tel:${site.phone?.replace(/\s/g, '')}`" class="font-semibold text-primary">{{ site.phone }}</a></p>
            <img :src="photo(1).image" :srcset="imageSet(photo(1).image)" sizes="360px" :alt="photo(1).alt" loading="lazy" width="640" height="400" class="mt-6 hidden aspect-[16/10] w-full max-w-xs rounded-md border border-border object-cover sm:block" />
          </div>
          <div class="contact-form rounded-md border border-border bg-card p-5 sm:p-7">
            <ContactForm />
          </div>
        </div>
      </section>
    </RenderLater>
  </div>
</template>

<script setup lang="ts">
// THE HOME PAGE. Every section is written out in the template above, under its own banner comment.
// To change a section, edit its markup. To move it, move the whole <section> block.
//
// Words and pictures still come from the dashboard: Dashboard > Home page switches sections on and off and holds
// their headings (read here as `sec.<name>`). The order of the sections is the order in this file.
import { computed, onBeforeUnmount, onMounted, reactive, ref, shallowRef } from 'vue';
import { useHead } from '@unhead/vue';
import { Swiper, SwiperSlide } from 'swiper/vue';
import { Autoplay } from 'swiper/modules';
import 'swiper/css';
import { formatDate, imageSet, useContent, useSite } from '../composables/useSite.js';
import { usePageSeo } from '../composables/useSeo.js';

// ── Data ──
const { data: site } = await useSite();
const home = await useContent('/api/public/home');
const portfolio = await useContent('/api/public/projects'); // every published project, for the map
const page = computed<any>(() => home.value.page || {});

// Sections switched on in the dashboard, by name.
const sec = computed<Record<string, any>>(() => Object.fromEntries(home.value.sections.filter((s: any) => s.enabled).map((s: any) => [s.id, s])));
const banners = computed<any[]>(() => home.value.sections.filter((s: any) => s.enabled && s.type === 'banner'));

const values = computed<any[]>(() => home.value.blocks.values || []);
const whyReasons = computed<any[]>(() => home.value.blocks.why || []);
const steps = computed<any[]>(() => home.value.blocks.process || []);
const expertise = computed<any[]>(() => (home.value.blocks.expertise || []).slice(0, sec.value.expertise?.count || 5));

// A project photo for the sections that show one; falls back to the hero picture.
function photo(index: number) {
  const list = home.value.projects;
  const project = list[index] || list[0];
  return { image: project?.image || '/brand/hero-1280.webp', alt: project?.image_alt || project?.title || '' };
}
const bannerImage = (banner: any, index: number): string => (banner.image && banner.image !== '/brand/hero-1280.webp' ? banner.image : photo(index).image);

// ── SEO ──
const heroImage = page.value.hero_image || '/brand/hero-1280.webp';
usePageSeo({
  title: page.value.seo_title || 'Construction & Waterproofing in Kenya | Pawil Ventures',
  description: page.value.seo_description || 'Building, renovation, interior design and waterproofing in Nairobi, Kitengela and beyond.',
});

// ── Hero slides: the home page record first, then the featured projects. Add or edit slides here. ──
const heroSlides = computed(() => [
  {
    id: 'main', bg_image: heroImage, alt: page.value.hero_image_alt || '', subtitle: page.value.eyebrow, title: page.value.title, description: page.value.excerpt,
    cta_text: page.value.cta_label || 'Get a Quote', cta_link: page.value.cta_url || '/get-a-quote', cta_text_2: 'View Our Projects', cta_link_2: '/projects',
  },
  ...home.value.projects.filter((p: any) => p.image !== heroImage).slice(0, 3).map((p: any) => ({
    id: p.slug, bg_image: p.image, alt: p.image_alt || p.title, subtitle: p.project_status === 'proposed' ? 'Proposed design' : p.category, title: p.title, description: p.excerpt,
    cta_text: 'View this project', cta_link: `/${p.slug}`, cta_text_2: 'Get a Quote', cta_link_2: '/get-a-quote',
  })),
]);
const HERO_DELAY = 6000;
const currentHeroSlide = ref(0);
const heroLoadedUpTo = ref(0);
const heroPaused = ref(false);
const heroSlide = computed(() => heroSlides.value[currentHeroSlide.value]);
let heroTimer: ReturnType<typeof setInterval> | undefined;

function showHeroSlide(i: number) {
  currentHeroSlide.value = i;
  heroLoadedUpTo.value = Math.max(heroLoadedUpTo.value, Math.min(i + 1, heroSlides.value.length - 1));
}
function startHeroTimer() {
  clearInterval(heroTimer);
  if (reducedMotion() || heroSlides.value.length < 2) return;
  heroTimer = setInterval(() => { if (!heroPaused.value && userActive.value && !document.hidden) showHeroSlide((currentHeroSlide.value + 1) % heroSlides.value.length); }, HERO_DELAY);
}
function goToHeroSlide(i: number) {
  showHeroSlide(i);
  startHeroTimer();
}
const reducedMotion = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// ── Counters (Dashboard > Cards and blocks, group "hero_stats"). A figure can use {projects} or {counties}.
//    Counters with no figure are not shown. ──
const liveValue = (value: unknown) => String(value ?? '').replace(/\{(\w+)\}/g, (_, key) => site.value.counts[key] ?? '');
// ── The four figures in the strip. A figure typed in Dashboard > CMS > Content blocks > Cards and blocks (group:
//    hero_stats) with the same title replaces the value here. {projects} and {counties} are live numbers.
//    "Population impacted" has no figure until you type your own: a dash is shown meanwhile. ──
const figures = computed<any[]>(() => {
  const typed = home.value.blocks.hero_stats || [];
  const find = (titles: string[]) => typed.find((c: any) => titles.includes(String(c.title).trim().toLowerCase()) && liveValue(c.value).trim());
  const figure = (title: string, value: string, icon: string, titles: string[] = []) => {
    const own = find([title.toLowerCase(), ...titles]);
    return { title, value: own?.value || value, icon: own?.icon || icon };
  };
  return [
    figure('Projects completed', '{projects}', 'building'),
    figure('Counties served', '{counties}', 'map', ['counties with projects']),
    figure('Population impacted', '—', 'globe'),
    find(['clients served']) ? figure('Clients served', '', 'users') : figure('Construction services', String(site.value.services.length), 'pencil'),
  ];
});
const progress = ref(0); // 0 to 1 while the figures count up
const counterBar = ref<HTMLElement | null>(null);
function counterText(counter: any) {
  const value = liveValue(counter.value);
  return value.replace(/\d[\d,]*/, (n) => Math.round(Number(n.replace(/,/g, '')) * progress.value).toLocaleString('en-KE'));
}
let observer: IntersectionObserver | undefined;
function countUp() {
  if (reducedMotion()) { progress.value = 1; return; }
  const start = performance.now();
  const tick = (now: number) => {
    const t = Math.min(1, Math.max(0, (now - start) / 1600));
    progress.value = 1 - (1 - t) ** 3;
    if (t < 1) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

// ── Carousels ──
const autoplay = (delay: number, on = true) => (on && !reducedMotion() ? { delay, disableOnInteraction: false, pauseOnMouseEnter: true } : false);
const clientRow = computed<any[]>(() => {
  const list = home.value.clients || [];
  return list.length ? Array.from({ length: Math.max(1, Math.ceil(8 / list.length)) }, () => list).flat() : [];
});

const projectsSwiper = shallowRef<any>(null);
const projectsNav = reactive({ index: 0, count: 0 });
function syncProjects(s: any) {
  projectsSwiper.value = s;
  holdAutoplay(s);
  Object.assign(projectsNav, { index: s.snapIndex, count: s.snapGrid.length });
}
const industriesSwiper = shallowRef<any>(null);
const industriesNav = reactive({ index: 0, count: 0 });
function syncIndustries(s: any) {
  industriesSwiper.value = s;
  holdAutoplay(s);
  Object.assign(industriesNav, { index: s.snapIndex, count: s.snapGrid.length });
}
const testimonialsSwiper = shallowRef<any>(null);
const testimonialsNav = reactive({ index: 0, count: 0 });
function syncTestimonials(s: any) {
  testimonialsSwiper.value = s;
  holdAutoplay(s);
  Object.assign(testimonialsNav, { index: s.snapIndex, count: s.snapGrid.length });
}

// ── Static content: edit freely ──
const serviceIcons: Record<string, string> = {
  'building-contractor': 'building', 'civil-engineering': 'pencil', 'construction-management': 'calendar', 'interior-design': 'home',
  'land-development': 'map', 'renovations-alterations': 'pencil', waterproofing: 'shield',
};
const quickLinks = [
  { title: 'Services', text: 'Building, civil works and interiors', to: '/services', icon: 'building' },
  { title: 'Projects', text: 'See our work and designs', to: '/projects', icon: 'pencil' },
  { title: 'Industries', text: 'Experience across property types', to: '/industries', icon: 'users' },
  { title: 'Book a visit', text: 'We come and look at your site', to: '/book-a-visit', icon: 'calendar' },
];

const openFaq = ref(0);
const estimatorTool = ref<any>(null);

onMounted(() => {
  heroLoadedUpTo.value = Math.min(1, heroSlides.value.length - 1);
  startHeroTimer();
  if (!counterBar.value) return;
  if (!('IntersectionObserver' in window)) { progress.value = 1; return; }
  observer = new IntersectionObserver(([entry]) => { if (entry.isIntersecting) { observer?.disconnect(); countUp(); } }, { threshold: 0.3 });
  observer.observe(counterBar.value);
});
onBeforeUnmount(() => {
  clearInterval(heroTimer);
  observer?.disconnect();
});
</script>

<style scoped>
/* ── Carousel dots: a 24px tap target around a small visible dot ── */
.dot { display: inline-flex; align-items: center; justify-content: center; min-width: 24px; height: 24px; padding: 0 2px; cursor: pointer; }
.dot::before { content: ''; display: block; width: 7px; height: 7px; border-radius: 9999px; background: var(--color-primary); opacity: .28; transition: width .3s ease, opacity .3s ease; }
.dot.is-active::before { width: 18px; opacity: 1; }
.hero-dots .dot::before, .st-navy .dot::before { background: #fff; opacity: .45; }
.st-navy .dot.is-active::before { opacity: 1; }
.hero-dots .dot.is-active::before { background: var(--brand-blue, #05a7e8); opacity: 1; }

/* ── Hero slide text cross-fade ── */
.hero-fade-enter-active, .hero-fade-leave-active { transition: opacity .35s ease; }
.hero-fade-enter-from, .hero-fade-leave-to { opacity: 0; }

/* ── Banners: the theme blue (#05A7E8) over the photo ── */
.theme-overlay { background: linear-gradient(90deg, rgb(3 104 144 / .97) 0%, rgb(3 114 158 / .92) 48%, rgb(3 114 158 / .55) 100%); }
@media (max-width: 40rem) { .theme-overlay { background: linear-gradient(180deg, rgb(3 104 144 / .95), rgb(3 114 158 / .92)); } }

/* ── Get in touch: a compact form ── */
.contact-form :deep(.input) { font-size: 0.8125rem; min-height: 2.5rem; }
.contact-form :deep(.label) { font-size: 0.75rem; }
.contact-form :deep(button.btn-dark) { width: auto; padding-inline: 1.75rem; }
</style>
