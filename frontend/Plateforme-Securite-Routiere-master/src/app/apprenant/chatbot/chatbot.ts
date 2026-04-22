import { Component, signal, ElementRef, ViewChild, AfterViewChecked, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ChatbotService, ChatResponse, SignInfo, SourceInfo } from '../../core/services/chatbot.service';
import { AuthService } from '../../core/services/auth.service';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';

interface Message {
  id: number;
  content: string;
  sender: 'user' | 'bot';
  timestamp: Date;
  isTyping?: boolean;
  signs?: SignInfo[];
  sources?: SourceInfo[];
  contextFound?: boolean;
  feedbackGiven?: 'positive' | 'negative' | null;
  feedbackComment?: string;
  feedbackSubmitted?: boolean;
  feedbackSubmitting?: boolean;
  feedbackError?: string;
  imageUrl?: string;
}

interface SuggestedQuestion {
  text: string;
  icon: string;
}

@Component({
  selector: 'app-chatbot',
  imports: [CommonModule, FormsModule],
  templateUrl: './chatbot.html',
  styleUrl: './chatbot.css',
})
export class Chatbot implements AfterViewChecked {
  private chatbotService = inject(ChatbotService);
  private authService = inject(AuthService);
  private sanitizer = inject(DomSanitizer);

  @ViewChild('messagesContainer') private messagesContainer!: ElementRef;
  @ViewChild('imageInput') private imageInput!: ElementRef<HTMLInputElement>;

  userMessage = '';
  isLoading = signal(false);
  isRecording = signal(false);
  isSpeaking = signal(false);
  messageIdCounter = 0;
  currentConversationId: number | null = null;
  private sessionId = 'session_' + Date.now();
  private recognition: any = null;
  private synthesis = window.speechSynthesis;

  // Conversation history sidebar
  conversations = signal<any[]>([]);
  showConversations = signal(false);

  messages = signal<Message[]>([
    {
      id: this.getNextId(),
      content: 'Bonjour ! 👋 Je suis votre assistant intelligent spécialisé en sécurité routière en Tunisie. Posez-moi n\'importe quelle question sur le code de la route, envoyez une image de panneau pour l\'identifier, ou utilisez le micro pour parler !',
      sender: 'bot',
      timestamp: new Date()
    }
  ]);

  suggestedQuestions: SuggestedQuestion[] = [
    { text: 'Quelles sont les règles de priorité à un carrefour ?', icon: 'fas fa-traffic-light' },
    { text: 'Comment réagir en cas d\'accident ?', icon: 'fas fa-car-crash' },
    { text: 'Quelle est la limite de vitesse en ville ?', icon: 'fas fa-tachometer-alt' },
    { text: 'Expliquez les panneaux d\'interdiction', icon: 'fas fa-ban' }
  ];

  constructor() {
    this.initConversation();
    this.loadConversations();
    this.initSpeechRecognition();
  }

  ngAfterViewChecked() {
    this.scrollToBottom();
  }

  getNextId(): number {
    return ++this.messageIdCounter;
  }

  scrollToBottom(): void {
    try {
      if (this.messagesContainer) {
        this.messagesContainer.nativeElement.scrollTop = this.messagesContainer.nativeElement.scrollHeight;
      }
    } catch (err) { }
  }

  initConversation(): void {
    if (this.authService.isAuthenticated()) {
      this.chatbotService.createConversation('Conversation - ' + new Date().toLocaleDateString()).subscribe({
        next: (conv) => { this.currentConversationId = conv.id; },
        error: () => { }
      });
    }
  }

  loadConversations(): void {
    if (this.authService.isAuthenticated()) {
      this.chatbotService.getConversations().subscribe({
        next: (convs) => { this.conversations.set(convs); },
        error: () => { }
      });
    }
  }

  loadConversation(conversationId: number): void {
    this.currentConversationId = conversationId;
    this.chatbotService.getMessages(conversationId).subscribe({
      next: (msgs) => {
        const mappedMsgs: Message[] = msgs.map(m => ({
          id: this.getNextId(),
          content: m.content,
          sender: m.role === 'user' ? 'user' as const : 'bot' as const,
          timestamp: new Date(m.created_at),
        }));
        if (mappedMsgs.length > 0) {
          this.messages.set(mappedMsgs);
        }
        this.showConversations.set(false);
      },
      error: () => { }
    });
  }

  newConversation(): void {
    this.messages.set([{
      id: this.getNextId(),
      content: 'Nouvelle conversation créée. Comment puis-je vous aider ?',
      sender: 'bot',
      timestamp: new Date()
    }]);
    this.initConversation();
    this.showConversations.set(false);
  }

  sendMessage(): void {
    if (!this.userMessage.trim() || this.isLoading()) return;

    const userMsg: Message = {
      id: this.getNextId(),
      content: this.userMessage,
      sender: 'user',
      timestamp: new Date()
    };

    this.messages.update(msgs => [...msgs, userMsg]);
    const question = this.userMessage;
    this.userMessage = '';
    this.isLoading.set(true);

    this.chatbotService
      .askQuestion(
        { question },
        this.currentConversationId || undefined
      )
      .subscribe({
        next: (response: ChatResponse) => {
          const botMsg: Message = {
            id: this.getNextId(),
            content: response.answer,
            sender: 'bot',
            timestamp: new Date(),
            signs: response.signs || [],
            sources: response.sources || [],
            contextFound: response.context_found,
            feedbackGiven: null,
          };
          this.messages.update(msgs => [...msgs, botMsg]);
          this.isLoading.set(false);
        },
        error: (err) => {
          const errorMsg: Message = {
            id: this.getNextId(),
            content: `❌ ${err.message || 'Erreur de connexion au serveur. Vérifiez que le backend est démarré.'}`,
            sender: 'bot',
            timestamp: new Date()
          };
          this.messages.update(msgs => [...msgs, errorMsg]);
          this.isLoading.set(false);
        }
      });
  }

  // ===== Image Upload & Detection =====

  triggerImageUpload(): void {
    this.imageInput?.nativeElement?.click();
  }

  onImageSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (!input.files?.length || this.isLoading()) return;

    const file = input.files[0];
    if (!file.type.startsWith('image/')) return;

    const imageUrl = URL.createObjectURL(file);
    const userMsg: Message = {
      id: this.getNextId(),
      content: '📷 Image envoyée pour détection de panneau',
      sender: 'user',
      timestamp: new Date(),
      imageUrl
    };
    this.messages.update(msgs => [...msgs, userMsg]);
    this.isLoading.set(true);

    this.chatbotService.detectSign(file, 'fr', this.currentConversationId || undefined).subscribe({
      next: (result) => {
        const signName = result.sign_name && result.sign_name !== 'undefined'
          ? result.sign_name
          : 'Panneau detecte';
        const description = result.description && result.description !== 'undefined'
          ? result.description
          : 'Analyse terminee.';
        const category = result.category && result.category !== 'undefined'
          ? result.category
          : '';
        const confidence = result.confidence && result.confidence !== 'undefined'
          ? result.confidence
          : '';

        let content = `🚦 **${signName}**\n\n`;
        content += `📋 ${description}\n\n`;
        if (category) {
          content += `📂 Catégorie : ${category}\n`;
        }
        if (confidence) {
          content += `🎯 Confiance : ${confidence}\n`;
        }
        if (category || confidence) {
          content += '\n';
        }
        if (result.rules?.length) {
          content += `📜 Règles :\n`;
          result.rules.forEach(r => content += `• ${r}\n`);
        }
        const botMsg: Message = {
          id: this.getNextId(),
          content,
          sender: 'bot',
          timestamp: new Date(),
          feedbackGiven: null,
        };
        this.messages.update(msgs => [...msgs, botMsg]);
        this.isLoading.set(false);
      },
      error: (err) => {
        this.messages.update(msgs => [...msgs, {
          id: this.getNextId(),
          content: `❌ ${err.message || 'Erreur lors de la détection du panneau.'}`,
          sender: 'bot',
          timestamp: new Date()
        }]);
        this.isLoading.set(false);
      }
    });

    input.value = '';
  }

  // ===== Speech-to-Text (STT) =====

  private initSpeechRecognition(): void {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) return;

    this.recognition = new SpeechRecognition();
    this.recognition.lang = 'fr-FR';
    this.recognition.interimResults = false;
    this.recognition.maxAlternatives = 1;

    this.recognition.onresult = (event: any) => {
      const transcript = event.results[0][0].transcript;
      this.userMessage = transcript;
      this.isRecording.set(false);
      this.sendMessage();
    };

    this.recognition.onerror = () => {
      this.isRecording.set(false);
    };

    this.recognition.onend = () => {
      this.isRecording.set(false);
    };
  }

  toggleRecording(): void {
    if (!this.recognition) {
      alert('La reconnaissance vocale n\'est pas supportée par votre navigateur.');
      return;
    }
    if (this.isRecording()) {
      this.recognition.stop();
      this.isRecording.set(false);
    } else {
      this.recognition.start();
      this.isRecording.set(true);
    }
  }

  // ===== Text-to-Speech (TTS) =====

  speakMessage(text: string): void {
    if (this.isSpeaking()) {
      this.synthesis.cancel();
      this.isSpeaking.set(false);
      return;
    }
    const cleanText = text.replace(/[*#📷🚦📋📂🎯📜❌👋•]/g, '').replace(/\n+/g, '. ');
    const utterance = new SpeechSynthesisUtterance(cleanText);
    utterance.lang = 'fr-FR';
    utterance.rate = 0.9;
    utterance.onend = () => this.isSpeaking.set(false);
    utterance.onerror = () => this.isSpeaking.set(false);
    this.isSpeaking.set(true);
    this.synthesis.speak(utterance);
  }

  selectQuestion(question: string): void {
    this.userMessage = question;
    this.sendMessage();
  }

  onKeyPress(event: KeyboardEvent): void {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      this.sendMessage();
    }
  }

  giveFeedback(message: Message, isPositive: boolean): void {
    if (message.feedbackGiven) return;
    const feedbackGiven = isPositive ? 'positive' : 'negative';
    this.updateMessage(message.id, {
      feedbackGiven,
      feedbackError: undefined,
      feedbackSubmitted: isPositive ? true : false,
      feedbackSubmitting: false,
      feedbackComment: message.feedbackComment || '',
    });

    if (isPositive) {
      const userQuestion = this.getUserQuestionFor(message);
      this.chatbotService.submitFeedback({
        session_id: this.sessionId,
        question: userQuestion,
        answer: message.content,
        language: 'fr',
        is_positive: true,
      }).subscribe({
        next: () => { /* deja confirme visuellement */ },
        error: () => {
          this.updateMessage(message.id, {
            feedbackSubmitted: false,
            feedbackError: 'Erreur lors de l\'envoi du feedback.'
          });
        }
      });
    }
  }

  submitNegativeFeedback(message: Message): void {
    if (message.feedbackGiven !== 'negative' || message.feedbackSubmitted) return;
    const userQuestion = this.getUserQuestionFor(message);
    this.updateMessage(message.id, { feedbackError: undefined, feedbackSubmitting: true });
    this.chatbotService.submitFeedback({
      session_id: this.sessionId,
      question: userQuestion,
      answer: message.content,
      language: 'fr',
      is_positive: false,
      comment: message.feedbackComment || undefined,
    }).subscribe({
      next: () => {
        this.updateMessage(message.id, {
          feedbackSubmitted: true,
          feedbackSubmitting: false,
        });
      },
      error: () => {
        this.updateMessage(message.id, {
          feedbackSubmitted: false,
          feedbackSubmitting: false,
          feedbackError: 'Erreur lors de l\'envoi du feedback.'
        });
      }
    });
  }

  private getUserQuestionFor(message: Message): string {
    const allMsgs = this.messages();
    const idx = allMsgs.findIndex(m => m.id === message.id);
    return idx > 0 ? allMsgs[idx - 1].content : '';
  }

  private updateMessage(id: number, patch: Partial<Message>): void {
    this.messages.update(msgs =>
      msgs.map(msg => msg.id === id ? { ...msg, ...patch } : msg)
    );
  }

  sanitizeSvg(svg: string): SafeHtml {
    return this.sanitizer.bypassSecurityTrustHtml(svg);
  }

  formatTime(date: Date): string {
    return date.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
  }

  toggleConversations(): void {
    this.showConversations.update(v => !v);
    if (this.showConversations()) {
      this.loadConversations();
    }
  }

  deleteConversation(id: number, event: Event): void {
    event.stopPropagation();
    this.chatbotService.deleteConversation(id).subscribe({
      next: () => {
        this.conversations.update(convs => convs.filter(c => c.id !== id));
        if (this.currentConversationId === id) {
          this.newConversation();
        }
      },
      error: () => { }
    });
  }
}
