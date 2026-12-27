Rails.application.routes.draw do
  root "home#index"

  resource :session, only: %i[ new create destroy ]
  resource :registration, only: %i[ new create ] do
    get :verify
    post :verify, action: :confirm
    post :resend
  end
  resources :passwords, param: :token, only: %i[ new create edit update ]
  resource :account, only: %i[ show update destroy ] do
    patch :password
    patch :email
    patch :theme
    patch :reminders
    patch :goal
  end
  # The turn-off link in the daily reminder email.
  get "reminders/off", to: "reminders#show", as: :reminders_off
  post "reminders/off", to: "reminders#destroy"

  # Old links from before study sets were called that.
  get "decks(/*rest)", to: redirect { |params, _req| "/sets/#{params[:rest]}".chomp("/") }

  # A new study set from pasted "question - answer" lines, no file needed.
  post "sets/paste", to: "pasted_sets#create", as: :pasted_sets

  # Shown to students as "study sets", so the addresses say /sets.
  resources :decks, path: "sets", only: %i[ index create show update destroy ] do
    member do
      post :generate
      get :study
    end
    resources :study_sessions, only: :create
    resources :cards, only: %i[ create update destroy ] do
      # Many cards at once from pasted text.
      post :import, on: :collection
      member do
        post :review
        post :regenerate
      end
    end
  end

  # The study room: read a PDF with a focus timer and sounds beside it.
  resources :readings, path: "room", only: %i[ index show create update destroy ] do
    get :file, on: :member
  end
  get "sets/:deck_id/read", to: "readings#open_set", as: :read_deck

  # The step-by-step plan for a whole course. One per student.
  resource :study_plan, path: "plan", only: %i[ show create update destroy ] do
    post :generate
    resources :steps, only: %i[ show update ], controller: "plan_steps" do
      resource :lesson, only: :create, controller: "plan_lessons"
      resource :quiz, only: %i[ show update ], controller: "plan_quizzes"
    end
  end

  # Redirect to localhost from 127.0.0.1 to use same IP address with Vite server
  constraints(host: "127.0.0.1") do
    get "(*path)", to: redirect { |params, req| "#{req.protocol}localhost:#{req.port}/#{params[:path]}" }
  end
  # Define your application routes per the DSL in https://guides.rubyonrails.org/routing.html

  # Reveal health status on /up that returns 200 if the app boots with no exceptions, otherwise 500.
  # Can be used by load balancers and uptime monitors to verify that the app is live.
  get "up" => "rails/health#show", as: :rails_health_check

  # Render dynamic PWA files from app/views/pwa/* (remember to link manifest in application.html.erb)
  # get "manifest" => "rails/pwa#manifest", as: :pwa_manifest
  # get "service-worker" => "rails/pwa#service_worker", as: :pwa_service_worker

  # Defines the root path route ("/")
  # root "posts#index"
end
