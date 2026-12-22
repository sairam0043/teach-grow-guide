import { MessageCircle } from "lucide-react";
import { Button } from "@/components/ui/button";

interface WhatsAppConsultationButtonProps {
  className?: string;
  message?: string;
  label?: string;
}

export default function WhatsAppConsultationButton({
  className,
  message = "Hi, I would like a free consultation with Cuvasol Tutor.",
  label = "Chat on WhatsApp",
}: WhatsAppConsultationButtonProps) {
  const whatsappMessage = encodeURIComponent(message);

  return (
    <Button
      asChild
      variant="outline"
      className={className}
    >
      <a
        href={`https://wa.me/919538517963?text=${whatsappMessage}`}
        target="_blank"
        rel="noopener noreferrer"
      >
        <MessageCircle className="mr-2 h-4 w-4" />
        {label}
      </a>
    </Button>
  );
}
