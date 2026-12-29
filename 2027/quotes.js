// One quote a day. Every line was found word for word in the author's own book (public-domain editions), not copied from a quote site.
const QUOTES = [
 [
  "Look within. Within is the fountain of good, and it will ever bubble up, if thou wilt ever dig.",
  "Marcus Aurelius"
 ],
 [
  "How many a man has dated a new era in his life from the reading of a book!",
  "Henry David Thoreau"
 ],
 [
  "You have seen how a man was made a slave; you shall see how a slave was made a man.",
  "Frederick Douglass"
 ],
 [
  "No man is free who is not master of himself.",
  "Epictetus"
 ],
 [
  "Nothing great was ever achieved without enthusiasm.",
  "Ralph Waldo Emerson"
 ],
 [
  "If you know the enemy and know yourself, you need not fear the result of a hundred battles.",
  "Sun Tzu"
 ],
 [
  "Resolve to perform what you ought; perform without fail what you resolve.",
  "Benjamin Franklin"
 ],
 [
  "No longer talk at all about the kind of man that a good man ought to be, but be such.",
  "Marcus Aurelius"
 ],
 [
  "For a tree to become great, it seeketh to twine hard roots around hard rocks!",
  "Friedrich Nietzsche"
 ],
 [
  "Fire tries gold, misfortune tries brave men.",
  "Seneca"
 ],
 [
  "In the long run men hit only what they aim at.",
  "Henry David Thoreau"
 ],
 [
  "Nothing ever comes to me, that is worth having, except as the result of hard work.",
  "Booker T. Washington"
 ],
 [
  "Trust thyself: every heart vibrates to that iron string.",
  "Ralph Waldo Emerson"
 ],
 [
  "Lameness is an impediment to the leg, but not to the will.",
  "Epictetus"
 ],
 [
  "Do not act as if thou wert going to live ten thousand years.",
  "Marcus Aurelius"
 ],
 [
  "Man is something that is to be surpassed.",
  "Friedrich Nietzsche"
 ],
 [
  "To be awake is to be alive.",
  "Henry David Thoreau"
 ],
 [
  "Do the thing, and you shall have the Power.",
  "Ralph Waldo Emerson"
 ],
 [
  "The clever combatant imposes his will on the enemy.",
  "Sun Tzu"
 ],
 [
  "Lose no time; be always employed in something useful; cut off all unnecessary actions.",
  "Benjamin Franklin"
 ],
 [
  "No tree which the wind does not often blow against is firm and strong.",
  "Seneca"
 ],
 [
  "That which is an obstacle on the road helps us on this road.",
  "Marcus Aurelius"
 ],
 [
  "Books must be read as deliberately and reservedly as they were written.",
  "Henry David Thoreau"
 ],
 [
  "Our strength grows out of our weakness.",
  "Ralph Waldo Emerson"
 ],
 [
  "First say to yourself who you wish to be, then do accordingly what you are doing.",
  "Epictetus"
 ],
 [
  "Success is to be measured not so much by the position that one has reached in life as by the obstacles which he has overcome while trying to succeed.",
  "Booker T. Washington"
 ],
 [
  "The art of life is more like the wrestler’s art than the dancer’s.",
  "Marcus Aurelius"
 ],
 [
  "One must still have chaos in one, to give birth to a dancing star.",
  "Friedrich Nietzsche"
 ],
 [
  "Only that day dawns to which we are awake.",
  "Henry David Thoreau"
 ],
 [
  "What I must do is all that concerns me, not what the people think.",
  "Ralph Waldo Emerson"
 ],
 [
  "He will win who knows when to fight and when not to fight.",
  "Sun Tzu"
 ],
 [
  "If it is not right, do not do it: if it is not true, do not say it.",
  "Marcus Aurelius"
 ],
 [
  "Nothing else can conquer Will except the Will itself.",
  "Epictetus"
 ],
 [
  "Things do not change; we change.",
  "Henry David Thoreau"
 ],
 [
  "The force of character is cumulative.",
  "Ralph Waldo Emerson"
 ],
 [
  "I am rising to the work of a human being.",
  "Marcus Aurelius"
 ],
 [
  "Nothing can bring you peace but yourself.",
  "Ralph Waldo Emerson"
 ],
 [
  "I know of no more encouraging fact than the unquestionable ability of man to elevate his life by a conscious endeavor.",
  "Henry David Thoreau"
 ],
 [
  "The soul is dyed by the thoughts.",
  "Marcus Aurelius"
 ],
 [
  "Discontent is the want of self-reliance: it is infirmity of will.",
  "Ralph Waldo Emerson"
 ]
];
// How the narrator introduces each of them.
const STORY = {
 "Marcus Aurelius": "Marcus Aurelius ruled an empire, and this is what he told himself.",
 "Epictetus": "Epictetus was once a slave, and this is what he taught.",
 "Frederick Douglass": "Frederick Douglass escaped slavery, and this is what he wrote.",
 "Booker T. Washington": "Booker T. Washington was born into slavery and built a school, and this is what he wrote.",
 "Henry David Thoreau": "Henry David Thoreau lived two years in a cabin in the woods, and this is what he came back with.",
 "Ralph Waldo Emerson": "Ralph Waldo Emerson wanted people to trust themselves, and this is how he put it.",
 "Sun Tzu": "Sun Tzu wrote the book on war, and this is what it says.",
 "Benjamin Franklin": "Benjamin Franklin wrote himself a list of rules, and this is one of them.",
 "Friedrich Nietzsche": "Friedrich Nietzsche wrote about becoming more than you are, and this is how he said it.",
 "Seneca": "Seneca was the teacher of an emperor, and this is what he wrote.",
};
