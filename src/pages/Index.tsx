import { useQuery } from "@tanstack/react-query";
import axios from "axios";
import { Link, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { Search, BookOpen, Calendar, CreditCard, ArrowRight, Users, Clock } from "lucide-react";
import { Helmet } from "react-helmet-async";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import PageLayout from "@/components/layout/PageLayout";
import TutorCard from "@/components/tutors/TutorCard";
import { Accordion, AccordionItem, AccordionTrigger, AccordionContent } from "@/components/ui/accordion";
import type { Tutor } from "@/data/mockTutors";
import { useAuth } from "@/contexts/AuthContext";
import API_URL from "@/config/api";
import ChooseOptionSection from "@/components/home/ChooseOptionSection";

const steps = [
  { icon: Search, title: "Find Your Tutor", description: "Browse expert tutors by subject, category, or location." },
  { icon: Calendar, title: "Book a Demo", description: "Try a free demo class to see if the tutor is a great fit." },
  { icon: BookOpen, title: "Start Learning", description: "Schedule weekly classes and begin your learning journey." },
  { icon: CreditCard, title: "Pay Securely", description: "Simple, transparent pricing with secure online payments." },
];

const Index = () => {
  const { user, role } = useAuth();
  const navigate = useNavigate();

  const { data: groupBatches = [], isLoading: isLoadingBatches } = useQuery<any[]>({
    queryKey: ['batches', 'advertisements'],
    queryFn: async () => {
      const res = await axios.get(`${API_URL}/batches?status=published,active`);
      return res.data;
    },
    staleTime: 5 * 60 * 1000
  });

  const handleBatchEnrollment = (batchId: string) => {
    if (!user) {
      sessionStorage.setItem("pending_batch_enrollment", batchId);
      navigate("/login");
      return;
    }
    navigate("/batches");
  };

  const { data: featuredTutors = [], isLoading } = useQuery<Tutor[]>({
    queryKey: ['tutors', 'featured'],
    queryFn: async () => {
      const res = await axios.get(`${API_URL}/tutors?status=approved&featured=true`);
      return res.data;
    },
    staleTime: 5 * 60 * 1000 // 5 minutes client-side cache
  });

  const schemaMarkup = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": "https://tutor.cuvasol.com/#organization",
        "name": "Cuvasol Tutor",
        "url": "https://tutor.cuvasol.com",
        "logo": {
          "@type": "ImageObject",
          "url": "https://tutor.cuvasol.com/logo.png"
        },
        "description": "Find expert tutors in academics, music, art, and more. Book a demo, schedule classes, and start your personalized learning journey with Cuvasol Tutor."
      },
      {
        "@type": "WebSite",
        "@id": "https://tutor.cuvasol.com/#website",
        "url": "https://tutor.cuvasol.com",
        "name": "Cuvasol Tutor",
        "publisher": {
          "@id": "https://tutor.cuvasol.com/#organization"
        }
      },
      {
        "@type": "FAQPage",
        "@id": "https://tutor.cuvasol.com/#faq",
        "mainEntity": [
          {
            "@type": "Question",
            "name": "How do I find a tutor?",
            "acceptedAnswer": {
              "@type": "Answer",
              "text": "Use our Browse Tutors page to search by subject, category, location, and class mode. You can filter results to find certified tutors that match your specific requirements."
            }
          },
          {
            "@type": "Question",
            "name": "How do I request a demo class?",
            "acceptedAnswer": {
              "@type": "Answer",
              "text": "Once you find a tutor you're interested in, visit their profile page and click the 'Book Demo' option. Select an available date and time slot, and submit the request. The tutor will confirm your session shortly."
            }
          },
          {
            "@type": "Question",
            "name": "How can I become a tutor?",
            "acceptedAnswer": {
              "@type": "Answer",
              "text": "Visit our 'Become a Tutor' page and fill out the detailed tutor registration form. Our team will review your credentials, background check, and experience, and respond within 2-3 business days."
            }
          },
          /*
          {
            "@type": "Question",
            "name": "Are all tutors verified?",
            "acceptedAnswer": {
              "@type": "Answer",
              "text": "Yes, every tutor on Cuvasol Tutor undergoes a comprehensive vetting and verification process including identity validation, educational credential verification, and background checks."
            }
          },
          */
          {
            "@type": "Question",
            "name": "What are your operating hours?",
            "acceptedAnswer": {
              "@type": "Answer",
              "text": "Our support team is available Monday to Saturday, 9:00 AM to 6:00 PM IST. We respond to all contact and support inquiries within 24 hours."
            }
          }
        ]
      }
    ]
  };

  return (
    <PageLayout>
      <Helmet>
        <title>Cuvasol Tutor - Find the Perfect Tutor Online & Offline</title>
        <meta name="description" content="Find expert tutors in academics, music, art, and more. Book a free demo class, schedule flexible weekly classes, and start your personalized learning journey with Cuvasol Tutor." />
        <meta property="og:title" content="Cuvasol Tutor - Find the Perfect Tutor Online & Offline" />
        <meta property="og:description" content="Find expert tutors in academics, music, art, and more. Book a free demo class, schedule flexible weekly classes, and start your personalized learning journey with Cuvasol Tutor." />
        <meta property="og:url" content="https://tutor.cuvasol.com" />
        <meta name="twitter:title" content="Cuvasol Tutor - Find the Perfect Tutor Online & Offline" />
        <meta name="twitter:description" content="Find expert tutors in academics, music, art, and more. Book a free demo class, schedule flexible weekly classes, and start your personalized learning journey with Cuvasol Tutor." />
        <script type="application/ld+json">
          {JSON.stringify(schemaMarkup)}
        </script>
      </Helmet>

      {/* Course Banner Advertisement (Paused)
      <div className="w-full bg-secondary/30 border-b">
        <div className="container max-w-7xl px-4 py-3 sm:py-4">
          <Link
            to="/ai-program"
            className="block overflow-hidden rounded-2xl border border-teal-500/20 hover:border-teal-500/50 transition-all duration-300 shadow-sm hover:shadow-md hover:scale-[1.005]"
          >
            <img
              src="/ai-program-banner.png"
              alt="AI Future Skills Program"
              className="w-full h-auto block"
            />
          </Link>
        </div>
      </div>
      */}

      {/* Hero */}
      <section className="relative overflow-hidden bg-primary py-20 lg:py-28">
        <div className="absolute inset-0 opacity-10">
          <div className="absolute -right-40 -top-40 h-80 w-80 rounded-full bg-accent" />
          <div className="absolute -bottom-20 -left-20 h-60 w-60 rounded-full bg-accent" />
        </div>
        <div className="container relative">
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7 }}
            className="mx-auto max-w-3xl text-center"
          >
            <h1 className="mb-6 text-4xl font-bold text-primary-foreground md:text-5xl lg:text-6xl">
              Find the Perfect Tutor with Cuvasol Tutor
            </h1>
            <p className="mb-8 text-lg text-primary-foreground/80 md:text-xl">
              Find expert tutors in academics, music, art, and more. Book a demo, schedule classes, and start your personalized learning journey today.
            </p>
            <div className="flex flex-col items-center gap-3 sm:flex-row sm:justify-center">
              <Button size="lg" variant="secondary" asChild>
                <Link to="/tutors">
                  Browse Tutors <ArrowRight className="ml-2 h-4 w-4" />
                </Link>
              </Button>
              {user ? (
                <Button size="lg" variant="secondary" asChild>
                  <Link to={role === "admin" ? "/dashboard/admin" : role === "tutor" ? "/dashboard/tutor" : "/dashboard/student"}>
                    Go to Dashboard
                  </Link>
                </Button>
              ) : (
                <Button size="lg" variant="secondary" asChild>
                  <Link to="/register/tutor">Become a Tutor</Link>
                </Button>
              )}
            </div>
          </motion.div>
        </div>
      </section>

      {/* Group batch advertisements */}
      <section className="py-16 bg-background">
        <div className="container">
          <div className="mb-8 flex items-end justify-between gap-4">
            <div>
              <h2 className="mb-2 text-3xl font-bold text-foreground md:text-4xl">Group Batches</h2>
              <p className="text-lg text-muted-foreground">Live interactive batches with a fixed weekly schedule</p>
            </div>
            <Button variant="outline" asChild className="hidden md:flex">
              <Link to="/batches">View All <ArrowRight className="ml-2 h-4 w-4" /></Link>
            </Button>
          </div>

          {isLoadingBatches ? (
            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {[1, 2, 3].map(i => (
                <Skeleton key={i} className="h-72 w-full rounded-xl" />
              ))}
            </div>
          ) : groupBatches.length > 0 ? (
            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {groupBatches.slice(0, 6).map(batch => {
                const fee = batch.pricing?.discountedFee || batch.pricing?.monthlyFee || 0;
                const scheduleText = batch.schedule?.map((slot: any) =>
                  `${slot.dayOfWeek}: ${slot.startTime} - ${slot.endTime}`
                ).join(", ");

                return (
                  <div key={batch._id} className="flex flex-col overflow-hidden rounded-xl border bg-card shadow-card">
                    <div className="border-b bg-primary/5 p-5">
                      <div className="mb-3 flex items-center justify-between gap-2">
                        <span className="rounded-full bg-primary/10 px-3 py-1 text-xs font-bold text-primary">
                          {batch.standard}
                        </span>
                        <span className="text-xs font-semibold text-muted-foreground">{batch.board}</span>
                      </div>
                      <h3 className="text-xl font-bold text-card-foreground">{batch.title}</h3>
                    </div>
                    <div className="flex-1 space-y-3 p-5 text-sm">
                      <div className="flex items-center gap-2 text-muted-foreground">
                        <BookOpen className="h-4 w-4 text-primary" />
                        <span><strong className="text-foreground">Subject:</strong> {batch.subject}</span>
                      </div>
                      <div className="flex items-start gap-2 text-muted-foreground">
                        <Clock className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                        <div>
                          <strong className="text-foreground">Timings:</strong> {scheduleText || "Timings to be announced"}
                        </div>
                      </div>
                      <div className="flex items-center gap-2 text-muted-foreground">
                        <Calendar className="h-4 w-4 text-primary" />
                        <span><strong className="text-foreground">Weekly classes:</strong> {batch.classesPerWeek || 2} classes</span>
                      </div>
                      <div className="flex items-center gap-2 text-muted-foreground">
                        <Users className="h-4 w-4 text-primary" />
                        <span><strong className="text-foreground">Class:</strong> {batch.standard}</span>
                      </div>
                    </div>
                    <div className="flex items-center justify-between border-t p-5">
                      <div>
                        <p className="text-xs text-muted-foreground">Price</p>
                        <p className="text-2xl font-bold text-primary">₹{fee.toLocaleString()}<span className="text-xs font-normal text-muted-foreground"> / month</span></p>
                      </div>
                      <Button onClick={() => handleBatchEnrollment(batch._id)} className="font-bold">
                        Enroll
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="rounded-xl border border-dashed p-10 text-center text-muted-foreground">
              No group batches available at the moment.
            </div>
          )}

          <div className="mt-8 text-center md:hidden">
            <Button variant="outline" asChild>
              <Link to="/batches">View All Batches <ArrowRight className="ml-2 h-4 w-4" /></Link>
            </Button>
          </div>
        </div>
      </section>

      {/* How it works */}
      <section className="py-20">
        <div className="container">
          <motion.div
            initial={{ opacity: 0 }}
            whileInView={{ opacity: 1 }}
            viewport={{ once: true }}
            className="mb-12 text-center"
          >
            <h2 className="mb-3 text-3xl font-bold text-foreground md:text-4xl">How It Works</h2>
            <p className="text-lg text-muted-foreground">Four simple steps to start learning</p>
          </motion.div>

          <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
            {steps.map((step, i) => (
              <motion.div
                key={step.title}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.1 }}
                className="rounded-xl border bg-card p-6 text-center shadow-card"
              >
                <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-primary/10">
                  <step.icon className="h-6 w-6 text-primary" />
                </div>
                <h3 className="mb-2 text-lg font-semibold text-card-foreground">{step.title}</h3>
                <p className="text-sm text-muted-foreground">{step.description}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Choose Option Section */}
      <ChooseOptionSection />

      {/* Featured tutors */}
      <section className="bg-secondary/50 py-20">
        <div className="container">
          <div className="mb-12 flex items-end justify-between">
            <div>
              <h2 className="mb-3 text-3xl font-bold text-foreground md:text-4xl">Featured Tutors</h2>
              <p className="text-lg text-muted-foreground">Learn from our top-rated educators</p>
            </div>
            <Button variant="outline" asChild className="hidden md:flex">
              <Link to="/tutors">View All <ArrowRight className="ml-2 h-4 w-4" /></Link>
            </Button>
          </div>

          <div className="flex md:grid md:grid-cols-3 gap-6 overflow-x-auto md:overflow-x-visible snap-x snap-mandatory pb-4 md:pb-0 -mx-4 px-4 md:mx-0 md:px-0 scrollbar-none">
            {isLoading ? (
              [1, 2, 3].map((i) => (
                <div key={i} className="flex-shrink-0 w-[290px] xs:w-[320px] md:w-auto md:max-w-none rounded-xl border bg-card p-4 shadow-card">
                  <Skeleton className="mb-4 h-48 w-full rounded-lg" />
                  <Skeleton className="mb-2 h-6 w-2/3" />
                  <Skeleton className="mb-4 h-4 w-1/3" />
                </div>
              ))
            ) : featuredTutors.length > 0 ? (
              featuredTutors.map((tutor) => (
                <div key={tutor.id} className="flex-shrink-0 w-[290px] xs:w-[320px] snap-center md:w-auto md:max-w-none">
                  <TutorCard tutor={tutor} />
                </div>
              ))
            ) : (
              <div className="w-full flex-shrink-0 text-center text-muted-foreground py-10 md:col-span-3">
                No featured tutors available yet.
              </div>
            )}
          </div>

          <div className="mt-8 text-center md:hidden">
            <Button variant="outline" asChild>
              <Link to="/tutors">View All Tutors <ArrowRight className="ml-2 h-4 w-4" /></Link>
            </Button>
          </div>
        </div>
      </section>

      {/* FAQ Section */}
      <section className="py-20 bg-background">
        <div className="container max-w-4xl">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="mb-12 text-center"
          >
            <h2 className="mb-3 text-3xl font-bold text-foreground md:text-4xl">Frequently Asked Questions</h2>
            <p className="text-lg text-muted-foreground">Got questions? We've got answers.</p>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: 0.1 }}
          >
            <Accordion type="single" collapsible className="w-full space-y-4">
              <AccordionItem value="item-1" className="border rounded-xl px-6 bg-card shadow-sm hover:shadow-md transition-shadow">
                <AccordionTrigger className="text-lg font-semibold text-foreground hover:no-underline py-5">
                  How do I find a tutor?
                </AccordionTrigger>
                <AccordionContent className="text-muted-foreground text-[15px] pb-5">
                  Use our Browse Tutors page to search by subject, class, location, and more. You can filter results to find tutors that match your specific requirements.
                </AccordionContent>
              </AccordionItem>

              <AccordionItem value="item-2" className="border rounded-xl px-6 bg-card shadow-sm hover:shadow-md transition-shadow">
                <AccordionTrigger className="text-lg font-semibold text-foreground hover:no-underline py-5">
                  How do I request a demo class?
                </AccordionTrigger>
                <AccordionContent className="text-muted-foreground text-[15px] pb-5">
                  Once you find a tutor you're interested in, visit their profile page and fill out the demo class request form. The tutor will contact you to schedule a session.
                </AccordionContent>
              </AccordionItem>

              <AccordionItem value="item-3" className="border rounded-xl px-6 bg-card shadow-sm hover:shadow-md transition-shadow">
                <AccordionTrigger className="text-lg font-semibold text-foreground hover:no-underline py-5">
                  How can I become a tutor?
                </AccordionTrigger>
                <AccordionContent className="text-muted-foreground text-[15px] pb-5">
                  Visit our Become a Tutor page and fill out the application form. Our team will review your application and get back to you within 2-3 business days.
                </AccordionContent>
              </AccordionItem>

              {/* 
              <AccordionItem value="item-4" className="border rounded-xl px-6 bg-card shadow-sm hover:shadow-md transition-shadow">
                <AccordionTrigger className="text-lg font-semibold text-foreground hover:no-underline py-5">
                  Are all tutors verified?
                </AccordionTrigger>
                <AccordionContent className="text-muted-foreground text-[15px] pb-5">
                  Yes, every tutor on our platform undergoes a comprehensive verification process including background checks, credential validation, and quality assessment.
                </AccordionContent>
              </AccordionItem>
              */}

              <AccordionItem value="item-5" className="border rounded-xl px-6 bg-card shadow-sm hover:shadow-md transition-shadow">
                <AccordionTrigger className="text-lg font-semibold text-foreground hover:no-underline py-5">
                  What are your operating hours?
                </AccordionTrigger>
                <AccordionContent className="text-muted-foreground text-[15px] pb-5">
                  Our support team is available Monday to Saturday, 9:00 AM to 6:00 PM. We respond to all inquiries within 24 hours.
                </AccordionContent>
              </AccordionItem>
            </Accordion>
          </motion.div>
        </div>
      </section>

      {/* CTA */}
      <section className="py-20">
        <div className="container">
          <div className="rounded-2xl bg-primary p-10 text-center md:p-16">
            <h2 className="mb-4 text-3xl font-bold text-primary-foreground md:text-4xl">Ready to Start Learning?</h2>
            <p className="mb-8 text-lg text-primary-foreground/80">Join with Cuvasol Tutor</p>
            <div className="flex flex-col items-center gap-3 sm:flex-row sm:justify-center">
              <Button size="lg" variant="secondary" asChild>
                <Link to="/register/student">Get Started Free</Link>
              </Button>








            </div>
          </div>
        </div>
      </section>
    </PageLayout>
  );
};

export default Index;
