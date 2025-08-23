// Custom Questions Bank - Embedded in frontend
export const customQuestions = [
  {
    question: "What is the capital of France?",
    options: ["London", "Paris", "Berlin", "Madrid"],
    correct: "Paris"
  },
  {
    question: "Which planet is known as the Red Planet?",
    options: ["Venus", "Mars", "Jupiter", "Saturn"],
    correct: "Mars"
  },
  {
    question: "Who wrote \"Romeo and Juliet\"?",
    options: ["Charles Dickens", "William Shakespeare", "Jane Austen", "Mark Twain"],
    correct: "William Shakespeare"
  },
  {
    question: "What is the largest ocean on Earth?",
    options: ["Atlantic Ocean", "Indian Ocean", "Arctic Ocean", "Pacific Ocean"],
    correct: "Pacific Ocean"
  },
  {
    question: "How many sides does a hexagon have?",
    options: ["5", "6", "7", "8"],
    correct: "6"
  },
  {
    question: "What is the chemical symbol for gold?",
    options: ["Ag", "Au", "Fe", "Cu"],
    correct: "Au"
  },
  {
    question: "Which year did World War II end?",
    options: ["1943", "1944", "1945", "1946"],
    correct: "1945"
  },
  {
    question: "What is the main ingredient in guacamole?",
    options: ["Tomato", "Avocado", "Onion", "Lime"],
    correct: "Avocado"
  },
  {
    question: "Which country is home to the kangaroo?",
    options: ["New Zealand", "Australia", "South Africa", "India"],
    correct: "Australia"
  },
  {
    question: "What is the largest mammal in the world?",
    options: ["African Elephant", "Blue Whale", "Giraffe", "Hippopotamus"],
    correct: "Blue Whale"
  },
  {
    question: "Which Renaissance artist painted the ceiling of the Sistine Chapel?",
    options: ["Raphael", "Michelangelo", "Leonardo da Vinci", "Donatello"],
    correct: "Michelangelo"
  },
  {
    question: "What is the smallest bone in the human body?",
    options: ["Incus", "Radius", "Malleus", "Stapes"],
    correct: "Stapes"
  },
  {
    question: "In Greek mythology, who is the king of the gods?",
    options: ["Zeus", "Apollo", "Hades", "Poseidon"],
    correct: "Zeus"
  },
  {
    question: "What is the largest lake in Africa?",
    options: ["Lake Tanganyika", "Lake Malawi", "Lake Victoria", "Lake Chad"],
    correct: "Lake Victoria"
  },
  {
    question: "What is the study of heredity called?",
    options: ["Biology", "Genetics", "Anatomy", "Physiology"],
    correct: "Genetics"
  },
  {
    question: "What is the largest internal organ in the human body?",
    options: ["Heart", "Lungs", "Brain", "Liver"],
    correct: "Liver"
  },
  {
    question: "What is the term for the study of language?",
    options: ["Philology", "Linguistics", "Etymology", "Semantics"],
    correct: "Linguistics"
  },
  {
    question: "What is the largest salt water lake in the world?",
    options: ["Dead Sea", "Great Salt Lake", "Caspian Sea", "Aral Sea"],
    correct: "Caspian Sea"
  }
];

// Helper function to shuffle questions
export function shuffleQuestions(questions) {
  return questions.map(v => [Math.random(), v]).sort().map(a => a[1]);
}

// Helper function to get random subset of questions
export function getRandomQuestions(count = 10) {
  const shuffled = shuffleQuestions([...customQuestions]);
  return shuffled.slice(0, Math.min(count, customQuestions.length));
}
