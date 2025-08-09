import React, { createContext, useContext, useReducer, useCallback, useEffect } from 'react';

// Workflow Types
export interface WorkflowStep {
  id: string;
  name?: string;
  title?: string;
  description: string;
  type: 'form' | 'action' | 'condition' | 'parallel' | 'api' | 'notification' | 'task' | 'review' | 'audit' | 'verification' | 'analysis' | 'planning' | 'upload' | 'automated' | 'consultation' | 'reporting' | 'identification' | 'assessment' | 'calculation' | 'strategy' | 'setup' | 'approval' | 'monitoring';
  status: 'pending' | 'running' | 'completed' | 'failed' | 'skipped';
  inputs?: Record<string, any>;
  outputs?: Record<string, any>;
  config?: Record<string, any>;
  dependencies?: string[];
  nextSteps?: string[];
  condition?: (context: WorkflowContext) => boolean;
  component?: React.ComponentType<any>;
  estimatedDuration?: number;
  estimatedTime?: string;
  actualDuration?: number;
  startTime?: number;
  endTime?: number;
  error?: string;
  icon?: string;
  instructions?: string[];
  requirements?: string[];
}

export interface Workflow {
  id: string;
  name: string;
  description: string;
  category?: string;
  estimatedDuration?: string;
  version?: string;
  status: 'draft' | 'active' | 'paused' | 'completed' | 'failed';
  steps: WorkflowStep[];
  currentStep?: string;
  context?: Record<string, any>;
  metadata?: Record<string, any>;
  createdAt?: number;
  updatedAt?: number;
  startedAt?: number;
  completedAt?: number;
  totalEstimatedDuration?: number;
  progress?: number;
}

export interface WorkflowContext {
  data: Record<string, any>;
  user: any;
  organization: any;
  environment: 'development' | 'staging' | 'production';
  variables: Record<string, any>;
}

// Workflow Actions
type WorkflowAction =
  | { type: 'START_WORKFLOW'; workflowId: string }
  | { type: 'PAUSE_WORKFLOW'; workflowId: string }
  | { type: 'RESUME_WORKFLOW'; workflowId: string }
  | { type: 'COMPLETE_STEP'; workflowId: string; stepId: string; outputs?: Record<string, any> }
  | { type: 'FAIL_STEP'; workflowId: string; stepId: string; error: string }
  | { type: 'UPDATE_CONTEXT'; workflowId: string; data: Record<string, any> }
  | { type: 'SET_CURRENT_STEP'; workflowId: string; stepId: string }
  | { type: 'UPDATE_PROGRESS'; workflowId: string; progress: number }
  | { type: 'ADD_WORKFLOW'; workflow: Workflow }
  | { type: 'REMOVE_WORKFLOW'; workflowId: string };

// Workflow State
interface WorkflowState {
  workflows: Record<string, Workflow>;
  activeWorkflows: string[];
  executionQueue: string[];
}

// Workflow Reducer
function workflowReducer(state: WorkflowState, action: WorkflowAction): WorkflowState {
  switch (action.type) {
    case 'ADD_WORKFLOW':
      return {
        ...state,
        workflows: {
          ...state.workflows,
          [action.workflow.id]: action.workflow,
        },
      };

    case 'START_WORKFLOW':
      const workflow = state.workflows[action.workflowId];
      if (!workflow) return state;
      
      return {
        ...state,
        workflows: {
          ...state.workflows,
          [action.workflowId]: {
            ...workflow,
            status: 'active',
            startedAt: Date.now(),
            currentStep: workflow.steps[0]?.id,
          },
        },
        activeWorkflows: [...state.activeWorkflows, action.workflowId],
      };

    case 'COMPLETE_STEP':
      const targetWorkflow = state.workflows[action.workflowId];
      if (!targetWorkflow) return state;

      const updatedSteps = targetWorkflow.steps.map(step =>
        step.id === action.stepId
          ? {
              ...step,
              status: 'completed' as const,
              outputs: action.outputs,
              endTime: Date.now(),
              actualDuration: step.startTime ? Date.now() - step.startTime : 0,
            }
          : step
      );

      // Find next step
      const currentStep = targetWorkflow.steps.find(s => s.id === action.stepId);
      const nextStepIds = currentStep?.nextSteps || [];
      const nextStep = nextStepIds.length > 0 
        ? targetWorkflow.steps.find(s => nextStepIds.includes(s.id))
        : targetWorkflow.steps.find((s, index) => {
            const currentIndex = targetWorkflow.steps.findIndex(step => step.id === action.stepId);
            return index === currentIndex + 1;
          });

      const allCompleted = updatedSteps.every(step => step.status === 'completed' || step.status === 'skipped');
      const progress = (updatedSteps.filter(s => s.status === 'completed').length / updatedSteps.length) * 100;

      return {
        ...state,
        workflows: {
          ...state.workflows,
          [action.workflowId]: {
            ...targetWorkflow,
            steps: updatedSteps,
            currentStep: allCompleted ? undefined : nextStep?.id,
            status: allCompleted ? 'completed' : targetWorkflow.status,
            completedAt: allCompleted ? Date.now() : undefined,
            progress,
          },
        },
        activeWorkflows: allCompleted 
          ? state.activeWorkflows.filter(id => id !== action.workflowId)
          : state.activeWorkflows,
      };

    case 'UPDATE_CONTEXT':
      const contextWorkflow = state.workflows[action.workflowId];
      if (!contextWorkflow) return state;

      return {
        ...state,
        workflows: {
          ...state.workflows,
          [action.workflowId]: {
            ...contextWorkflow,
            context: {
              ...contextWorkflow.context,
              ...action.data,
            },
            updatedAt: Date.now(),
          },
        },
      };

    default:
      return state;
  }
}

// Workflow Context
const WorkflowEngineContext = createContext<{
  state: WorkflowState;
  dispatch: React.Dispatch<WorkflowAction>;
  startWorkflow: (workflow: Workflow) => void;
  executeWorkflow: (workflowId: string) => Promise<void>;
  completeStep: (workflowId: string, stepId: string, outputs?: Record<string, any>) => void;
  updateContext: (workflowId: string, data: Record<string, any>) => void;
  getWorkflow: (workflowId: string) => Workflow | undefined;
  getActiveWorkflows: () => Workflow[];
} | null>(null);

// Workflow Engine Provider
export function WorkflowEngineProvider({ children }: { children: React.ReactNode }) {
  const [state, dispatch] = useReducer(workflowReducer, {
    workflows: {},
    activeWorkflows: [],
    executionQueue: [],
  });

  const startWorkflow = useCallback((workflow: Workflow) => {
    dispatch({ type: 'ADD_WORKFLOW', workflow });
    dispatch({ type: 'START_WORKFLOW', workflowId: workflow.id });
  }, []);

  const executeWorkflow = useCallback(async (workflowId: string) => {
    dispatch({ type: 'START_WORKFLOW', workflowId });
    
    const workflow = state.workflows[workflowId];
    if (!workflow) return;

    // Auto-execute simple action steps
    for (const step of workflow.steps) {
      if (step.type === 'action' && step.config?.autoExecute) {
        try {
          // Simulate async operation
          await new Promise(resolve => setTimeout(resolve, step.estimatedDuration || 1000));
          dispatch({ type: 'COMPLETE_STEP', workflowId, stepId: step.id });
        } catch (error) {
          dispatch({ 
            type: 'FAIL_STEP', 
            workflowId, 
            stepId: step.id, 
            error: error instanceof Error ? error.message : 'Unknown error'
          });
        }
      }
    }
  }, [state.workflows]);

  const completeStep = useCallback((workflowId: string, stepId: string, outputs?: Record<string, any>) => {
    dispatch({ type: 'COMPLETE_STEP', workflowId, stepId, outputs });
  }, []);

  const updateContext = useCallback((workflowId: string, data: Record<string, any>) => {
    dispatch({ type: 'UPDATE_CONTEXT', workflowId, data });
  }, []);

  const getWorkflow = useCallback((workflowId: string) => {
    return state.workflows[workflowId];
  }, [state.workflows]);

  const getActiveWorkflows = useCallback(() => {
    return state.activeWorkflows.map(id => state.workflows[id]).filter(Boolean);
  }, [state.workflows, state.activeWorkflows]);

  return (
    <WorkflowEngineContext.Provider value={{
      state,
      dispatch,
      startWorkflow,
      executeWorkflow,
      completeStep,
      updateContext,
      getWorkflow,
      getActiveWorkflows,
    }}>
      {children}
    </WorkflowEngineContext.Provider>
  );
}

// Workflow Hook
export function useWorkflow() {
  const context = useContext(WorkflowEngineContext);
  if (!context) {
    throw new Error('useWorkflow must be used within a WorkflowEngineProvider');
  }
  return context;
}

// Alternative export name for convenience
export const useWorkflowEngine = useWorkflow;

// Workflow Step Components
export function WorkflowStepRenderer({ workflow, step }: { workflow: Workflow; step: WorkflowStep }) {
  const { completeStep, updateContext } = useWorkflow();

  const handleStepComplete = (outputs?: Record<string, any>) => {
    completeStep(workflow.id, step.id, outputs);
  };

  const handleContextUpdate = (data: Record<string, any>) => {
    updateContext(workflow.id, data);
  };

  if (step.component) {
    const StepComponent = step.component;
    return (
      <StepComponent
        step={step}
        workflow={workflow}
        onComplete={handleStepComplete}
        onUpdateContext={handleContextUpdate}
      />
    );
  }

  // Default step renderers
  switch (step.type) {
    case 'form':
      return (
        <div className="p-6 border rounded-design-lg bg-neutral-white">
          <h3 className="text-lg font-medium text-neutral-900 mb-2">{step.name}</h3>
          <p className="text-neutral-600 mb-4">{step.description}</p>
          <div className="flex gap-2">
            <button
              onClick={() => handleStepComplete({ formData: 'example' })}
              className="px-4 py-2 bg-primary-500 text-white rounded-design-md hover:bg-primary-600 transition-colors"
            >
              Complete Step
            </button>
          </div>
        </div>
      );

    case 'action':
      return (
        <div className="p-6 border rounded-design-lg bg-accent-blue-50">
          <h3 className="text-lg font-medium text-neutral-900 mb-2">{step.name}</h3>
          <p className="text-neutral-600 mb-4">{step.description}</p>
          <div className="flex items-center gap-2 text-accent-blue-600">
            <div className="animate-spin w-4 h-4 border-2 border-current border-t-transparent rounded-full"></div>
            <span>Processing...</span>
          </div>
        </div>
      );

    default:
      return (
        <div className="p-6 border rounded-design-lg bg-neutral-50">
          <h3 className="text-lg font-medium text-neutral-900 mb-2">{step.name}</h3>
          <p className="text-neutral-600">{step.description}</p>
        </div>
      );
  }
}
