# Custom Questions System

This system allows you to add your own trivia questions to mix with API questions, solving the problem of repetitive questions from the Open Trivia Database.

## How It Works

1. **Custom questions** are stored in `custom-questions.txt`
2. **API questions** are fetched from Open Trivia Database
3. **Mixed questions** are randomly selected from both sources
4. **Default ratio**: 30% custom questions, 70% API questions

## Adding Custom Questions

### Method 1: Interactive Script (Recommended)
```bash
cd backend
node add-question.js
```
This will guide you through adding questions step by step.

### Method 2: Manual Editing
Edit `custom-questions.txt` directly using this format:
```
Question|Option A|Option B|Option C|Option D|Correct Answer
```

Example:
```
What is the capital of France?|London|Paris|Berlin|Madrid|Paris
Which planet is known as the Red Planet?|Venus|Mars|Jupiter|Saturn|Mars
```

**Important**: 
- Use `|` (pipe) to separate fields
- The correct answer must match one of the options exactly
- Lines starting with `#` are comments and will be ignored

## Configuration

You can control the mix ratio when starting a game by modifying the `fetchQuestions` call in your frontend:

```javascript
// In your game start logic, you can pass these options:
const questions = await fetchQuestions({
  topics: 'General Knowledge',
  difficulty: 'medium',
  useCustomQuestions: true,        // Enable/disable custom questions
  customQuestionRatio: 0.3         // 30% custom questions (0.0 to 1.0)
});
```

## API Endpoints

### Reload Custom Questions
```bash
POST /reload-custom-questions
```
Reloads the custom questions file without restarting the server.

### Get Custom Questions Info
```bash
GET /custom-questions-info
```
Returns information about loaded custom questions.

## Benefits

1. **More Variety**: Mix of custom and API questions
2. **No Repetition**: Custom questions add variety to API questions
3. **Easy to Add**: Simple text file format or interactive script
4. **Flexible**: Control the ratio of custom vs API questions
5. **Reliable**: Custom questions work even if API is down

## Tips

- Add questions in different categories to match your game topics
- Keep custom questions high quality and factually accurate
- Use the interactive script to avoid formatting errors
- Reload questions after editing the file to see changes immediately

## Troubleshooting

**Questions not loading?**
- Check the file format in `custom-questions.txt`
- Ensure correct answers match options exactly
- Use the `/custom-questions-info` endpoint to verify loading

**Want to disable custom questions?**
- Set `useCustomQuestions: false` in the fetchQuestions call
- Or set `customQuestionRatio: 0.0`

**Want only custom questions?**
- Set `customQuestionRatio: 1.0` (100% custom questions)
