import { MessageCircle } from "lucide-react";
import { Button } from "@/components/ui/button";

const consultationMessage = encodeURIComponent(
  "Hi, I would like a free consultation with Cuvasol Tutor."
);

interface WhatsAppConsultationButtonProps {
  className?: string;
}

export default function WhatsAppConsultationButton({
  className,
}: WhatsAppConsultationButtonProps) {
  return (
    <Button
      asChild
      variant="outline"
      className={className}
    >
      <a
        href={`https://wa.me/919538517963?text=${consultationMessage}`}
        target="_blank"
        rel="noopener noreferrer"
      >
        <MessageCircle className="mr-2 h-4 w-4" />
        Chat on WhatsApp
      </a>
    </Button>
  );
}
