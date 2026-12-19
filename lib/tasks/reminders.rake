namespace :reminders do
  desc "Email today's review reminder to students with cards due"
  task send: :environment do
    puts "Sent #{DailyReminder.send_all} daily reminder(s)."
  end
end
